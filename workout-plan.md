# BeyondMatrix workout and fitness implementation plan

**Proposed for review · 13 December 2026**

Scope covers the member webapp, Beyond API and a later native app. This document proposes work only.

## What a member can do at the first release

Open Home, tap **Start workout**, choose Push day, and see the last completed sets beside today's targets. Enter weight and reps with one hand, tick off each set and start a rest countdown. Pause, lock the phone, resume and finish. The summary shows time, completed sets, volume, personal records and estimated calories when available. Home and History update once, even after reconnecting or retrying Finish.

Keep **Quick log** for members who only want to enter a name and minutes. Keep passes, gym switching, Gym Visits and Shop accessible. Ship the web experience first. Device imports and sharing with trainers have separate releases and permissions.

## What we can reuse

| Current system | Implementation decision |
| --- | --- |
| The live layout renders `LiveMemberArea`. The routine builder, timer and local store run in demo mode. | Split the live workout routes into focused components. Reuse interaction patterns from the demo. Keep fixture data out of live accounts. |
| `beyond-api/src/customer.ts` serves `GET/POST /api/v1/training`. The last 50 quick logs are keyed by phone. | Preserve the endpoint and every existing row. Add a paginated history that combines quick logs and structured sessions. |
| Gymatrix already supplies authorized assignments through `GET /api/v1/connections/:id/workouts`. Exercises have names, free-text rep targets, sets, durations, rest and instructions. | Add a Start action to the existing assignment view. Preserve original instructions and rep ranges. Keep actual performance in Beyond. |
| The member shell currently requests `/me?include=passes` on workout routes. The API already has a local `/account` route. | Load the personal workspace from Beyond independently. Load gym context separately when needed. Keep personal logging usable if Gymatrix times out. |
| Fastify 5, TypeScript, Zod, postgres.js, checksummed SQL migrations, PostgreSQL, Next.js static export and Recharts are in place. | Keep the existing stack, Compose services and migration runner. No new ORM, message broker or paid fitness API is required for the first release. |

## Delivery sequence

Estimates are planning ranges for one full-time developer including tests. Revisit after the first milestone. Native platform setup, store review and external content approval can extend the calendar.

| Milestone | Scope | Exit check | Effort |
| --- | --- | --- | --- |
| 1. Identity and first session | Ownership, API contracts, feature flag, migrations, live session route, basic set logging and history | Two accounts remain isolated. Finish is safe to retry. Quick logs still work. | 4–6 days |
| 2. Workout builder and player | Library, routine scheduling, starter plans, assigned workout launch, rest timer, previous sets, offline recovery | A complete workout survives a reload and a dropped connection. | 7–10 days |
| 3. Home, progress and pilot | Dashboard, goals, calorie estimates, records, charts, summary sharing, accessibility, regression and load tests | Pilot users can train through a Gymatrix outage with zero Gymatrix calls per set. | 5–8 days |
| 4. Native health sync | Capacitor feasibility test, Android and iOS permissions, imports, reconciliation and deletion | Actual devices pass consent, repeated import, overlap and revocation tests. | 10–15 days |
| 5. Extensions | Opt-in trainer progress, advanced visualizations, challenges, nutrition and optional AI | Estimate and enable each separately after pilot feedback. | Separate scope |

**First web release estimate — 16–24 developer days.** Milestones 1–3 form the initial web release. Pilot each slice behind a flag. Keep device data optional throughout.

## Member experience

### Home

- Keep the dolphin logo, charcoal and lime palette, gym switcher and swipeable pass cards. Prioritize **Resume workout** above other actions when a session is open.
- Show the date, greeting, today's scheduled routine, target muscles, exercise count and duration if known. Without a scheduled routine, offer **Start empty workout**, **Choose routine** and **Quick log**. An assignment date alone does not establish a training schedule.
- Show active calories against a personal goal, workout minutes, steps and distance with source and last update. Offer manual entry for steps and distance. Display missing values as unavailable. Use zero only for known zero values.
- Show weekly active days, calories, workout streak and monthly verified gym visits. Reuse the existing visit charts and respect their partial-history indicators. Keep a gym name beside attendance and the active fitness identity beside personal totals.

### Workouts

| View | Interaction |
| --- | --- |
| Today | Resume, start empty, choose a personal routine or start an authorized gym assignment. Keep personal and gym sections clearly labeled. |
| Library | Search by name and filter by muscle, equipment and movement type. Show instructions, image when licensed, alternatives and private custom exercises. |
| Routines | Create, copy, edit, favorite, reorder and schedule weekdays. Include editable push/pull/legs, upper/lower and full-body starter plans. Store set targets, rep ranges, time and rest. |
| Active session | Show elapsed time, estimated active calories and volume. Each row has set number, previous result, load, reps or duration, optional effort rating (RPE) and completion. Allow warm-ups, add/remove, undo, pause and skip/extend rest. |
| Finish and history | Review incomplete sets, confirm Finish or discard, edit past results, repeat a workout, save as template and view records. Provide a previewable share card with opt-in fields. Exclude phone, gym identifiers, body measurements and private notes by default. |
| Progress | Exercise-specific strength trends, volume, personal records, weekly time, workout consistency and optional weight history. Keep attendance and training distinct. |

Design for 320 px through desktop. Use numeric keyboards, visible labels, 44 px touch targets, a sticky action above the keyboard, screen-reader chart summaries and reduced motion. Keep a clear **Saved on device**, **Syncing**, **Synced** or **Needs review** status. Confirm destructive actions.

## Ownership and Gymatrix boundaries

1. Resolve a stable Beyond account ID from the verified session. Give it a personal fitness profile independent of gym connections. Switching gyms changes available assignments and visits while personal history follows the account.
2. A phone login can represent multiple people. For the initial release, show one explicitly labeled personal workspace per login. Explain that anyone who can sign in to that account can see its logs. Keep linked members' assignments in their own authorized views. Never infer that a relative's plan, measurements or past performance belong to the primary member. Require confirmation before using a linked plan for one's own session.
3. Offer separately protected individual profiles before enabling private health imports on shared accounts. Require an independently verified identity or separate unlock for the selected individual. A gym selection, a profile dropdown and a shared OTP alone cannot distinguish people. Define recovery, phone change, account deletion and device removal before pilot.
4. Keep the current Gymatrix authorization checks and expiry windows. A pass-only or revoked connection cannot fetch or launch assigned workouts. Validate access on launch through the existing mirror. Hide expired or withdrawn trainer content, including cached copies. Preserve independently recorded performance. Allow personal routines and quick logs during outages.
5. Read gym records through the Beyond API and existing worker budget. Reuse the authorized assignment response and record its ID, connection and revision hash. Match exercises by reviewed mapping, with an unmapped text exercise fallback. Keep protected trainer content separate from personal set history. A later plan edit cannot change completed results.
6. No direct Gymatrix database access, per-set writes, timer polling, background fan-out across gyms or automatic trainer reporting. Later sharing requires explicit recipient, fields, expiry, withdrawal and an audit trail. Never send raw device records to a gym.

## Beyond API and storage

Use additive SQL migrations after `003_gym_sync_budget.sql` in `beyond-api/migrations`. Leave applied migrations intact. Keep the two copies of `member-api-contract.ts` synchronized and covered by the existing contract test.

| Proposed tables | Important fields and rules |
| --- | --- |
| `fitness_accounts`, `fitness_profiles`, `fitness_goals`, `body_measurements` | Verified account mapping, profile ID, time zone, preferred units, optional height, dated weights and goals. Keep historical values for reproducible estimates. |
| `exercises`, `exercise_media` | Stable ID, aliases, muscles, equipment, tracking mode, instructions, source revision, rights and attribution. Scope custom entries to their creator. |
| `workout_templates`, `workout_template_exercises`, `workout_schedule` | Owner, revision, ordered movement targets, rest and recurring local weekdays. Keep starter plans versioned and copy on edit. |
| `workout_sessions`, `workout_session_exercises`, `workout_sets` | Client UUID, profile, optional connection reference, origin, planned targets, state, timestamps, paused time, revision, set order, load, reps, RPE, duration and completion. |
| `workout_mutations`, `fitness_jobs` | Unique operation per profile, payload hash and prior outcome. Transactionally enqueue changed dates and exercises for bounded recomputation. |
| `personal_records`, `daily_activity_summaries` | Derived, rebuildable records by profile, exercise or local date. Track source coverage and calculation version. |
| `health_connections`, `health_records` | Native phase only. Store consent scopes, sync cursor, provider, source device, external ID, interval, units, revision and deletions. |

Reuse `connection_references` and the existing gym mirror. Index session history by profile, start time and ID. Index previous results by profile, exercise and completion time. Use composite ownership constraints and a partial unique index for one active or paused session per profile. Store timestamps in UTC with the session's local time zone. Store normalized kg, metres and seconds.

Keep legacy `personal_workouts` as the quick-log source initially. Page both histories by time and ID with a source discriminator. Preserve original timestamps and label quick logs as duration-only. Do not fabricate sets, records or exercise intensity. Compare row counts and total minutes by account before any later backfill. Never include a migrated row twice.

### Proposed authenticated routes under `/api/v1`

| Routes | Purpose |
| --- | --- |
| `GET/PATCH /fitness/profile`, `/fitness/goals`, `GET/POST /fitness/measurements` | Units, time zone, targets and optional measurements |
| `GET /fitness/exercises`, `POST /fitness/exercises` | Paged, filtered in-app search and private exercises |
| `GET/POST /fitness/routines`, `PATCH/DELETE /fitness/routines/:id` | Routine contents, weekday schedule and revisions |
| `POST /fitness/sessions`, `GET /fitness/sessions/:id`, `GET /fitness/sessions` | Start, resume, previous results and paginated history |
| `POST /fitness/sessions/:id/mutations` | Bounded batches for sets, pause, resume, finish, corrections and discard |
| `GET /fitness/dashboard`, `GET /fitness/progress` | Local daily summaries, goals, streaks, charts and records for bounded periods |
| `POST /fitness/health/import`, `DELETE /fitness/health/connections/:id` | Later native sync, disconnect and optional imported-data deletion |

Derive ownership from the session on every operation. Validate inputs, state transitions and request sizes with Zod. Reuse same-origin controls and rate limits. Return a conflict with the current revision on stale changes. Keep personal responses private and exclude identifiers, measurements, workout bodies and health payloads from logs.

## Reliable logging and recovery

- Save edits immediately in an account-scoped IndexedDB draft and operation queue. Store a start time, accumulated pauses and rest deadline. Recompute timers when the app returns to the foreground. Avoid a request per keystroke or timer tick.
- Flush batches on set completion, pause, finish, reconnect and app resume. Retry transient failures with backoff and jitter. Respect rate-limit responses. Treat background sync as an enhancement. An expired login pauses uploads until the same identity returns.
- Cache only the static workout shell and permitted resources for offline reopening. Never cache authenticated API responses in the service worker. Protect local drafts, expire them, warn before sign-out with unsynced work and clear local data on confirmed sign-out. Never replay another account's queue.
- Apply each operation once using its UUID, profile, payload hash and expected revision. In one transaction, validate the state, save sets, finalize totals and enqueue recalculation. Return the original result on identical retry. Reject changed payloads under a reused ID.
- If two devices conflict, retain both drafts and offer review or a separate copy. Finish requires at least one completed set or an explicit duration-only log. Corrections and deletions rebuild affected totals and records.

## Metrics and content

| Metric | Rule |
| --- | --- |
| Workout time | Completed sessions excluding pauses, plus duration-only logs. Rest counts toward session time. Check-in time remains attendance only. |
| Volume and progression | Sum external kg × reps for completed working sets. Show timed and unweighted exercise results separately. Compare matching exercises, units and set types with previous sessions. Highlight best load, reps at load and session volume. |
| Consistency | Count distinct local training dates. A streak can end today or yesterday while today is still open. Use Monday-based local weeks. Do not treat missing visit pages as zero. |
| Estimated calories | Use dated body weight and a reviewed activity intensity. For each segment, multiply `3.5 × kg × minutes / 200` by MET for total energy or `max(MET − 1, 0)` for active energy. Exclude pauses, account for rest separately and round after summing. Label estimates. Leave unknown inputs blank. |
| Daily totals | Prefer device coverage, then MET estimates, then manual values for the same interval and metric. Count only uncovered portions once. Use an authoritative full-day total alone when interval detail is missing. Keep active and total energy separate. |
| Charts | Start with a calorie goal ring, weekly duration bars, strength and weight lines, record cards and consistency calendar. Add stacked volume and a muscle map using weekly completed sets versus stated targets. |

Use the [Compendium of Physical Activities](https://pacompendium.com/) as the cited reference for versioned MET mappings. Test the brief's example of 80 kg, 60 minutes and 3.5 MET as a single segment, yielding 294 total and 210 active kcal. Treat the result as an estimate.

Start with a small reviewed catalog and original starter routines. Evaluate [RepDB's data terms](https://github.com/RepDB/exercise-dataset#license-summary) before importing. Record the exact revision, display attribution in Credits and exclude premium samples. Keep restricted data inside the application and avoid exposing a reusable dataset or bulk export. Review rights for each text and image source separately. Use original content where distribution terms are unclear.

## Native health and later releases

Prototype a Capacitor build against the static export. Verify login cookies, approved origins, mobile networking and sign-out before adopting a plugin. Test [Android Health Connect](https://developer.android.com/health-and-fitness/health-connect/get-started) and [Apple HealthKit](https://developer.apple.com/documentation/healthkit/authorizing-access-to-health-data) independently. The browser release uses manual inputs and session estimates.

Start with opt-in, read-only steps, distance, active energy and workouts. Add weight, heart rate and sleep only with separate user choices and defined screens. Support denied or partial access, provider changes, duplicate devices, edited and deleted records, disconnect and deletion. Rebuild affected local days after changes. Test reconnection on real devices before rollout.

Later, prioritize trainer-approved progress sharing, achievements, challenges, muscle maps and progressive overload suggestions. Treat nutrition, food search, optional AI plans, renewals and shop fulfillment as separately scoped projects. Budget for hosting, storage, distribution and optional providers separately.

## Verification and rollout

1. **Automated tests** — Cover timers after sleep, invalid sets, unit conversions, rep ranges, calorie math, record corrections, midnight boundaries, time zones, duplicates, provider overlap and missing values.
2. **Database and API tests** — Migrate a disposable copy, check legacy totals, test concurrent Finish, wrong-account access, shared numbers, pass-only restrictions, revoked assignments, multi-gym switching and a stopped Gymatrix service.
3. **Mobile tests** — Run a full routine at 320, 390 and 768 px plus desktop. Verify keyboard, screen reader, reload offline, resume, login expiry, two-device edits, share preview and existing pass, visit and shop flows.
4. **Performance targets** — At expected pilot load, aim for local set feedback under 100 ms, p95 Beyond mutation latency under 300 ms and p95 dashboard latency under 500 ms. Measure against staging. Instrument queue age, sync conflicts, failures and Gymatrix requests per session. Require zero Gymatrix calls for set edits, timers, completion and personal analytics.
5. **Release** — Back up the Beyond database, apply additive migrations, deploy compatible API and worker, then enable web features for test accounts. Expand after reconciliation and outage tests pass. Keep new starts switchable off while existing drafts can finish and sync. Roll back to Quick log without dropping new tables.

**First implementation task after approval** — Deliver one signed-in member starting, saving, resuming and finishing one exercise end to end. Verify data isolation, retry behavior and legacy history before expanding the library or dashboard.
