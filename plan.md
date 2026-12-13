# Beyond Matrix and Gymatrix integration plan

See the [workout and fitness implementation plan](workout-plan.md) for the proposed expansion of personal training, assigned routines, Home, progress charts and device sync.

The member API and sync worker now live in the sibling `../beyond-api` repository. This checkout owns the webapp and Compose entry points. Both builds run independently. The API and worker share a PostgreSQL request budget and contact Gymatrix through its existing private routes. See the [release guide](README.md#production-release) for staging and pilot setup. The starting point below records the state before implementation.

The first production release lets a gym member verify their registered phone, open the correct membership pass, and see an owner-applied freeze or renewal on the next refresh. Launch with a display-only pass. Gymatrix continues to make admission decisions.

## Starting point

| Component | Current checkout | Planned change |
| --- | --- | --- |
| Gymatrix backend | Fastify 5, TypeScript, PostgreSQL, Drizzle, postgres.js, Pino, and Vitest. It already computes effective memberships and supports shared phones. | Add a private member integration module that reuses the identity and membership services. |
| Gymatrix owner webapp | Staff manage member records and memberships. | Add a permission-controlled workflow to grant, review, and withdraw delegated access. |
| Gymatrix admin webapp | A separate application and repository. | The pilot can use deployment configuration for gym enablement. Add admin controls only if support needs to manage rollout there. |
| Beyond Matrix webapp | Next.js static export. Login, linked profiles, pass expiry, renewals, and orders use fixtures or browser storage. Pass detail routes are generated from demo IDs. | Keep the screens and connect them to a typed member API. |
| Beyond Matrix API | In this workspace, `beyond-api` contains an empty directory named `schema.sql`. Compose references `beyond-web`, while the actual app is `beyond-webapp`. | Locate any separately maintained API before creating the service. Replace the stale Compose paths and database bootstrap with a tested local setup and versioned migrations. |

The hosted Gymatrix revision, infrastructure capacity, and SMS provider need confirmation during phase 0. The Beyond Matrix parent README contains a credential-shaped Tailscale key. Check its status, revoke it if valid, and coordinate removal from documentation and published history before wider distribution.

## Service boundary and stack

```text
Member browser
  ├── Static assets → CDN → Beyond Matrix webapp
  └── Same-origin /api/v1/* → Beyond Matrix Fastify API
                                ├── Beyond Matrix PostgreSQL
                                ├── SMS verification provider
                                └── Private HTTPS → Gymatrix /internal/beyond/v1
                                                      └── Gymatrix services and PostgreSQL
```

Gymatrix owns gym records, membership terms, access grants, attendance, trainer assignments, renewal pricing, invoices, and payments. Beyond owns member accounts, login sessions, connection references, saved routines, and personal activity. The browser receives only the fields required for its screen. The private API gives Gymatrix control over authorization and lets its storage schema evolve independently.

- **Runtime.** Use Fastify 5 and TypeScript on a supported Node.js LTS release compatible with the deployed Gymatrix stack. Start with one member API organized into auth, connections, passes, and a Gymatrix client.
- **Persistence.** Use a separate PostgreSQL database, service credentials, Drizzle migrations, and bounded postgres.js pools. Beyond connects to Gymatrix exclusively through the private API.
- **Contracts.** Define Fastify request and response schemas, publish versioned OpenAPI, and generate or type-check the web client against it. Use explicit response fields to control disclosure. [Fastify validation and serialization](https://fastify.dev/docs/latest/Reference/Validation-and-Serialization/)
- **Hosting.** Keep static assets on the CDN. Route same-origin API requests at the edge to the member API and bypass shared caching for every authenticated response. [Next.js static exports](https://nextjs.org/docs/app/guides/static-exports)
- **Operations.** Use Pino, request IDs shared across both APIs, dependency metrics, Vitest, and integration tests with PostgreSQL. Use PostgreSQL for atomic session and login controls initially. Evaluate Redis if load testing shows contention.

## Phone sign-in, account linking, and recovery

1. Normalize numbers using the Gymatrix Indian mobile-number rules. Start an SMS challenge with a generic response. Apply cross-instance limits by phone and IP, resend cooldowns, and a provider spending cap.
2. Verify the provider challenge against its phone, expiry, and attempt limit. Consume it exactly once, including during concurrent verification. Issue a fresh opaque session ID in a host-only, Secure, HttpOnly cookie with a suitable SameSite policy. Enforce origin and CSRF checks for mutations. [NIST authentication guidance](https://pages.nist.gov/800-63-4/sp800-63b.html)
3. Beyond sends the verified account subject and phone to Gymatrix over private HTTPS using dedicated, rotatable service credentials with a restricted audience and scope. Gymatrix resolves records only in participating organizations.
4. For an unambiguous primary member, open the pass after successful verification. For several authorized gym records, show a switcher. Preserve distinct tenant and member identities even when names or birthdays match.
5. In enabled gyms, linked FAMILY, FRIEND, and OTHER profiles share passes, visits, and assigned workouts by default after verification of the shared phone. An organization owner can withdraw access or restore it with a pass-only restriction. Record those changes and keep restrictions on the member record across phone changes. Disputed legacy claims go to the front desk for review.
6. Distinguish an unlinked account, a linked member with no membership, and a linked member with a frozen or expired pass. Give each a meaningful screen. Only show another person's identifying information after authorization.
7. Revalidate the grant, tenant, member, and phone binding on protected reads. A phone change, deletion, withdrawn permission, or disabled gym must take effect on the next request. Handle changed or recycled numbers through audited staff-assisted relinking and fresh verification. A reassigned phone must not inherit the previous holder's personal data.

Use a stable Beyond account ID. Store hashed session tokens with expiry and revocation, OTP challenge references and attempt state, and opaque connection IDs mapping accounts to Gymatrix organization/member pairs. Enforce uniqueness on an account's connection to a given organization/member pair. Gymatrix owns grant state and revocation. Resolve a connection from the authenticated account on every request. Scope pass and activity queries to that connection.

## API contracts

| Public route | Behavior |
| --- | --- |
| `POST /api/v1/auth/challenges` | Start phone verification and return a challenge reference. |
| `POST /api/v1/auth/challenges/{id}/verify` | Consume verification and establish the session. |
| `GET /api/v1/me` | Restore the session and list currently authorized connections. |
| `GET /api/v1/connections/{id}/passes` | Read the member's summary and relevant terms. |
| `GET /api/v1/connections/{id}/passes/{passId}` | Check connection ownership and term membership before returning detail. |
| `POST /api/v1/auth/logout` | Revoke the session and clear the cookie. |
| `GET /api/v1/connections/{id}/attendance` | Later release. Return cursor-paginated visits. |
| `GET /api/v1/connections/{id}/workouts` | Later release. Return assignments and ordered exercises. |

Gymatrix's private v1 contract initially needs two operations: resolve eligible connections for the verified subject, and read authorized passes for a connection. Carry member context and service identity together. Opaque identifiers are references that must pass authorization on both sides. Return consistent errors for expired sessions, unavailable resources, throttling, and upstream outages. Keep a Gymatrix outage distinguishable from an empty pass list.

### Pass content and behavior

- Return the pass ID, display name, organization-scoped member number, gym and branch labels, plan-name snapshot, term status, start and exclusive expiry instants, membership timezone, coverage end where applicable, available actions, and an as-of timestamp. Keep staff notes, biometric data, other people's details, and internal payment records out of the response.
- Reuse Gymatrix's effective-term selection and current coverage calculation. Test the inclusive start and exclusive expiry, including local midnight. Calculate the final valid display day in the timezone stored on the term.
- Preserve pending, active, frozen, expired, and cancelled states. Show a future renewal separately from the current term when both exist. Display an expiring-soon label only for a qualifying active pass. Distinguish term end from uninterrupted coverage end.
- Fetch on open, refresh, and return to the tab. If Gymatrix is unavailable, show a retryable unavailable state. An old active pass cannot establish current access.

## Webapp integration and feature ownership

| Feature | Delivery plan |
| --- | --- |
| Login, dashboard, profile, and switcher | Replace fixture-based sign-in with the challenge flow and session bootstrap. Drive the dashboard from the selected connection. Clear member-specific data on logout or switch and discard late responses from the previous profile. |
| Pass detail | Replace fixture-generated dynamic routes with a static detail page, for example `/memberships/pass/?id=…&connection=…`. Verify direct navigation and hard refresh with a pass issued after the web build. |
| Gym visits and personal activity | Read gym check-ins and check-outs from Gymatrix. Store self-logged activity in Beyond. Label the source and support open gym visits and pagination. |
| Assigned and personal workouts | Read trainer assignments, templates, and ordered exercises from Gymatrix. Store favorites, custom routines, session progress, and completions in Beyond. Deduplicate completion retries. |
| Renewals and receipts | Obtain the quote and eligibility from Gymatrix. Use an idempotent renewal command, a verified provider callback, and reconciliation for delayed or duplicate payments. Refresh the authoritative pass after Gymatrix applies payment. |
| Shop and orders | Decide who owns inventory, selling, fulfillment, and refunds before enabling checkout. Keep simulated payments and orders isolated from production. |

Keep Zustand for UI selections and in-progress interactions. Retire persisted demo authentication, fixture passes, and browser-generated renewals on production cutover. Keep session credentials out of browser storage. If the demo remains available, isolate its state and entry point from production.

## Performance, observability, and failure handling

- Cap Beyond's concurrency against Gymatrix, bound database pools, paginate history, and set request and query deadlines. Measure discovery on staging. The existing primary-phone lookup index starts with organization ID, while phone discovery can span enabled gyms. Inspect the query plan at representative volumes before adding an index.
- Keep the first release synchronous for pass reads. Bound retries for safe reads and stop retrying during sustained failure. Owner login, attendance, renewals, and biometric processing must remain available when Beyond or SMS delivery fails.
- Monitor SMS delivery and verification, pass latency and error rate, Gymatrix query times, pool saturation, and owner API latency. Propagate correlation IDs and redact phones, OTPs, cookies, and service credentials. Alert on SMS and Gymatrix failures independently.
- Proposed pilot gates are pass API p95 below 500 ms, server errors below 1% at twice forecast pilot peak, and owner API p95 within 10% of its comparable baseline. Set the test workload from pilot gym count and observed traffic. These figures are targets to validate.
- Add event delivery only when a measured latency, scale, or notification requirement warrants it. Use a transactional Gymatrix outbox, versioned events, idempotent consumers, replay, and reconciliation. Keep current pass and grant checks authoritative.

## Delivery sequence and acceptance gates

| Phase | Deliverable | Gate |
| --- | --- | --- |
| 0. Verify deployment | Confirm deployed revisions, migrations, hosting, private networking, SMS provider, any separate API repository, and credential remediation. Choose the pilot and measure owner API performance. | Staging represents production membership and identity behavior. |
| 1. Gymatrix contract | Ship scoped integration routes, organization enablement, grant controls, and pass projection behind a feature flag. | Compare results with owner screens for primary, delegated, disputed, deleted, multi-gym, future, frozen, expired, and cancelled records. Test same-ID/context substitution across members and gyms as authorization-denial cases. |
| 2. Member API | Build migrations, SMS adapter, sessions, Gymatrix client, pass routes, health checks, and logging. | Exercise challenge expiry, resend, concurrent verification, session revocation, phone change, authorization on every read, and provider outages. |
| 3. Web cutover | Connect login, switcher, dashboard, list, and detail. Add loading, empty, revoked, and unavailable states. | On a clean phone browser, sign in, open a real deep link, switch profiles, refresh, and log out without exposing another member's data. |
| 4. Pilot | Enable one gym, then a small cohort. Use additive migrations, independent releases, and a tested database restore. | Owner freeze, resume, and renewal appear on refresh. Grant withdrawal stops access on the next read. Performance gates pass. Disable the pilot flag and verify owner operations. |
| 5. Expand | Release attendance and assigned workouts, then personal activity sync. Introduce payments after reconciliation is ready. | Each feature has an owner, scoped contract, tenant-isolation tests, support procedure, and independent rollout flag. |

The first pilot should include one primary member, one linked shared-phone profile, and a real membership that staff can freeze and renew. Verify that an individual withdrawal removes the profile from the next read and that restoring access returns it.

## Implementation references

- Gymatrix backend: `src/db/schema/members.schema.ts`, `src/db/migrations/0044_member_identity.sql`, and `src/db/migrations/0046_member_phone_succession.sql` cover identity and shared phones.
- Gymatrix backend: `src/db/schema/memberships.schema.ts` and `src/modules/memberships/effective-membership.ts` define term boundaries and effective coverage.
- Beyond Matrix webapp: `lib/store.ts`, `lib/member-passes.ts`, and `app/(fitness)/memberships/[passId]/page.tsx` contain the demo state, expiry calculation, and build-time pass routes to replace.
