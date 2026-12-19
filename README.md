# BeyondMatrix Fitness

BeyondMatrix is the Gymatrix member app. Members verify their registered Indian mobile number to view Gymatrix passes, gym visits, and assigned workouts. The Fastify API and sync worker live in the sibling `../beyond-api` checkout. Both projects have their own package manifests, lockfiles, Docker build contexts and release artifacts. Gymatrix decides access and membership status.

## Quick start

Keep `beyond-api` and `beyond-webapp` side by side (and `../../gymatrix/backend` for the seeded development Gymatrix). Run these from `beyond-webapp`.

| Goal | Command |
| --- | --- |
| Deploy or update production | `npm run deploy` |
| Production logs, status, stop | `npm run deploy -- logs -f api`, `npm run deploy -- ps`, `npm run deploy -- down` |
| Develop everything in Docker | `npm run docker:dev` |
| Stop the Docker development stack | `npm run docker:dev -- down` |

**Production.** The first `npm run deploy` writes `.env.production` with generated database, throttle and proxy secrets, then stops. Fill in:
- `DOMAIN` (for example `members.example.com`) to serve HTTPS directly on ports 80 and 443 with automatic certificates, or leave it empty, set `APP_ORIGIN` and put your own HTTPS proxy in front of `127.0.0.1:3001`.
- `GYMATRIX_API_ORIGIN` and `GYMATRIX_SERVICE_TOKEN` (the same value as Gymatrix's `BEYOND_SERVICE_TOKEN`).
- `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` for sign-in codes on WhatsApp, with the approved templates described in the [API README](../beyond-api/README.md#whatsapp-messages). Set `OTP_DELIVERY=twilio` and the `TWILIO_*` settings to use SMS instead.

Run `npm run deploy` again. It checks the settings, builds the images, applies migrations and waits until the API and web are healthy. Run the same command after pulling new code. Back up `.env.production` and the `beyond-member-app_member_data` volume.

**Development without Docker** (API restarts on save):

```sh
cd ../beyond-api
cp .env.example .env        # fill in GYMATRIX_SERVICE_TOKEN and THROTTLE_HMAC_KEY
npm run dev:db              # local PostgreSQL on 127.0.0.1:5433
npm run dev:migrate
npm run dev                 # API on :5001; sign-in codes print here
npm run dev:worker          # optional, in another terminal
cd ../beyond-webapp && npm run dev -- --port 3001
```

## Deploy on Dokploy

BeyondMatrix deploys as two Dokploy Compose apps, one per repository. You provide the database and run migrations yourself.

1. **Database.** Create a PostgreSQL 16 database (for example a Dokploy PostgreSQL service). Note its internal connection URL.
2. **beyond-api app.** Create a Compose app from the `beyond-api` repository, branch `feature/beyond-gymatrix`, compose path `./docker-compose.dokploy.yml`. Paste [`.env.dokploy.example`](../beyond-api/.env.dokploy.example) into Environment and fill it in. Do not add a domain. Deploy. It runs `api` and `worker`.
3. **Migrations.** Open the `api` container's terminal in Dokploy and run `node dist/migrate.js --apply`. Repeat after any update that adds files to `migrations/`. Until then `/health/ready` reports the API as unhealthy.
4. **beyond-webapp app.** Create a Compose app from this repository with compose path `./docker-compose.dokploy.yml`. Set `EDGE_PROXY_TOKEN` to the same value as the API (see [`.env.dokploy.example`](.env.dokploy.example)). Under Domains, add your domain for service `web`, port `8080`, with HTTPS. Deploy.
5. **Gymatrix.** On the Gymatrix backend, set `BEYOND_SERVICE_TOKEN` (equal to `GYMATRIX_SERVICE_TOKEN`), `BEYOND_ENABLED_ORGANIZATIONS`, and `BEYOND_ALLOWED_IPS` (your Dokploy server's outbound address), and apply its migrations through `0056`.

The web app forwards `/api/v1/*` to `beyond-api:5001` on `dokploy-network`. Set `BEYOND_API_UPSTREAM` if the API runs elsewhere. `APP_ORIGIN` in the API must be exactly the web domain, for example `https://members.example.com`.

## Member data during a Gymatrix outage

Beyond PostgreSQL stores the last verified profile and effective pass for each linked connection. Opening or refreshing the gym screens revalidates the verified phone with Gymatrix. A separate worker checks for due profiles after five minutes and warms the first page of history, visits and assigned workouts. Only accounts with a valid session and activity in the previous 15 minutes qualify. Each pass through the queue handles up to 12 profiles and 12 pages. The worker waits 30 seconds after each pass. Additional pages are saved when opened. Successful synchronization removes withdrawn connections and discards pages on scope changes.

Overlapping requests for the same data share a fetch within each API instance. A PostgreSQL budget limits all replicas together to 24 Gymatrix requests per second by default. Set `GYMATRIX_MAX_RPS` consistently on every replica and adjust it using owner API latency measurements. After transient failures the shared cooldown lasts at least five seconds. When Gymatrix is unreachable, Beyond shows the last successful sync time. The offline viewing window is 24 hours for a primary profile and 15 minutes for a linked profile. A withdrawal made during an outage can therefore take up to 15 minutes to take effect on a linked profile. Unvisited profiles require a successful initial sync. Snapshots are for display. The Beyond service, database and SMS verification service must still be reachable.

Shop item requests and personal workout logs belong to the verified Beyond account and work independently of Gymatrix. The catalog uses INR prices managed in Beyond PostgreSQL. Item requests record the product and quoted price without collecting payment or promising fulfillment. Both screens display the latest 50 records. Repeated submissions with the same request ID are idempotent.

## Run with Docker Compose

Keep `beyond-api` and `beyond-webapp` side by side for Compose. This repository defines only the web container. Its `compose.yaml` and `compose.dev.yaml` include the backend services (database, migrations, API, worker and the seeded development Gymatrix) from `../beyond-api`. The web-only build runs from this repository on its own.

### Local development with sample data

From this repository, run:

```sh
npm run docker:dev
```

The command creates `.env.development` with local secrets on first run and starts Next.js, Caddy, the Beyond API, sync worker and database, and a local Gymatrix API and database. It applies both sets of migrations and seeds a sample membership, visit, and assigned workout. It uses the sibling Gymatrix backend checkout at `../../gymatrix/backend`.

Open [http://localhost:3001/login/](http://localhost:3001/login/) and enter **98765 00011**. Get the six-digit code from `npm run docker:dev -- logs --tail 30 api`. Console codes are enabled only for this local development integration. Changes to `app/`, `components/`, `lib/`, and `public/` are mounted into the Next.js development server. Rerun the startup command after changing API code or dependencies.

Stop with `npm run docker:dev -- down`. The development databases use their own volumes. To use a different port, change `WEB_PORT` in `.env.development` and reopen the new localhost URL.

### Use Gymatrix running on localhost:5000

1. Stop the current development stack with `npm run docker:dev -- stop` before changing `.env.development`.
2. In `.env.development`, set `GYMATRIX_API_ORIGIN=http://host.docker.internal:5000`. Docker uses this hostname to reach Gymatrix on the host.
3. In the local Gymatrix backend's `.env`, set `BEYOND_SERVICE_TOKEN` to the same value as Beyond's `GYMATRIX_SERVICE_TOKEN` and set `BEYOND_ENABLED_ORGANIZATIONS` to the comma-separated IDs of the gyms to enable. Apply Gymatrix migrations through `0055_beyond_default_linked_access` and restart the local Gymatrix server.
4. Run `npm run docker:dev` and sign in again. The host-backed development stack has a separate database and sessions from the seeded stack. Console OTPs remain available in the Beyond API logs.

### Gymatrix is running but passes fail to sync

Gymatrix's `/health/ready` checks basic database connectivity. The member lookup also requires the Beyond access tables. If `POST /internal/beyond/v1/connections` returns 503, check the Gymatrix backend's active database first. Running the API on localhost can still point it at a remote development database.

From the Gymatrix backend checkout, verify the intended development database and review any pending migrations. Run `npm run db:migrate` there to apply them. The BeyondMatrix Compose migration job only updates its own database. After the retry delay, select **Refresh gym data** in BeyondMatrix. Existing sessions can sync without signing in again.

### Connect to an existing Gymatrix API

Copy [the Compose environment example](.env.compose.example) to `.env` in this directory. Fill in the Beyond database password, throttle key, proxy token, Gymatrix API origin and service token, and Twilio Verify credentials. Generate each of the three local secrets independently, for example with `openssl rand -hex 32`. Gymatrix must have migrations through `0055_beyond_default_linked_access` and your gym in its Beyond enablement list.

```sh
docker compose up --build -d --wait
```

Open [http://localhost:3001](http://localhost:3001). Compose starts PostgreSQL, applies the Beyond migrations, then starts Fastify and the webapp. The webapp serves the static export and proxies `/api/v1/*` on the same origin. The web port binds to loopback. PostgreSQL and Fastify use Docker networking.

- For a Gymatrix API running on the Docker host, set `GYMATRIX_API_ORIGIN=http://host.docker.internal:<port>`. For hosted Gymatrix, use its private HTTPS integration origin and the matching service token.
- Change `WEB_PORT` if 3001 is in use. For any browser hostname other than `localhost`, set `APP_ORIGIN` to the exact origin you open.
- Use `docker compose logs migrate api worker web` to diagnose startup, and `docker compose down` to stop the stack. The `member_data` volume survives a normal stop. Changing the password in `.env` for an initialized volume also requires updating the PostgreSQL role password.

## Run locally without Docker

Run `npm ci` in each project. Copy `../beyond-api/.env.example` to `../beyond-api/.env` and configure Beyond PostgreSQL, the Gymatrix origin, credentials and SMS provider. In `beyond-api` run `npm run build`, then `npm run migrate`. Start `npm start` and `npm run worker` in separate terminals. The API listens on port 5001 by default.

From `beyond-webapp`, run `npm run dev -- --port 3001` and open the origin specified by `APP_ORIGIN`. Next.js proxies `/api/v1` to the local member API.

### Demo build

Set `NEXT_PUBLIC_MEMBER_MODE=demo` before building or starting the webapp to use the fixture-only experience. **Explore demo** opens linked family profiles. Demo sign-in uses the numbers below.

| Demo phone (+91) | Code | Linked members |
| --- | --- | --- |
| 98765 43210 | 123456 | Alex, Jamie, and Riley Morgan |
| 91234 56780 | 123456 | Taylor Brooks |

Each profile keeps its own gym assignments, saved and custom workouts, resumable session, daily logs, bag, and order history in browser storage. The exercise library includes eight locally hosted animated MP4 demonstrations.

Mock passes expire relative to the first sign-in date. The final seven days show as expiring soon. Eligible passes can be renewed for 30 days through demo checkout. Frozen passes show a front-desk message. Phone verification, gym data, shop checkout, and renewal payments are simulated.

Run `npm run typecheck` for TypeScript checks and `npm run build` to create a static export in `out/`.

## Production release

1. Apply Gymatrix migrations through `0055_beyond_default_linked_access` on staging and ship the Gymatrix backend and owner webapp. Qualify the schema migration during a quiet period given the index builds on existing tables. Set `BEYOND_SERVICE_TOKEN` to a random secret of at least 32 characters and `BEYOND_ENABLED_ORGANIZATIONS` to a comma-separated pilot list. Route `/internal/beyond/v1/*` over a private HTTPS integration origin or restrict it at ingress to the member API. Set `GYMATRIX_API_ORIGIN` to that origin and `GYMATRIX_SERVICE_TOKEN` to the same secret. For a token rotation, Gymatrix accepts `BEYOND_PREVIOUS_SERVICE_TOKEN` alongside the current token until Beyond has switched.
2. Build the API with `docker build -t beyond-member-api ../beyond-api`. Run `node dist/migrate.js --apply` as a one-off migration job against the dedicated Beyond database. Run the image with its normal command to serve requests and a separate instance with `node dist/worker.js` for sync. Configure database TLS where appropriate, use injected secrets, and set the exact public web origin in `APP_ORIGIN`. Probes are `/health/live` and `/health/ready`. Size the upstream and database budgets across all replicas.
3. Provision a Twilio Verify service for six-digit SMS codes. Confirm delivery to the intended Indian carriers, configure provider spend alerts, and tune `SMS_DAILY_LIMIT` for the pilot. Keep production builds in live mode by leaving `NEXT_PUBLIC_MEMBER_MODE` unset. [Twilio Verify](https://www.twilio.com/docs/verify/api/verification)
4. Configure the HTTPS API origin in Pages as `BEYOND_API_ORIGIN`. Give Pages the secret `BEYOND_EDGE_PROXY_TOKEN` and the API the same value as `EDGE_PROXY_TOKEN`. The Pages Function forwards the browser cookie and origin, and supplies the Cloudflare client address for throttling. For a separate same-origin reverse proxy, configure its trusted addresses using `TRUSTED_PROXIES` and bypass shared caching for `/api/v1/*`.
5. Apply Gymatrix migrations through `0055_beyond_default_linked_access` before deploying the updated Gymatrix API. In enabled gyms, verifying the shared phone gives access to the passes, visits, and assigned workouts of profiles linked to the primary member. Existing restrictions carry forward. In Gymatrix, open **Activity → Beyond Matrix access** on the primary or linked member’s profile to withdraw or restore access for an individual. Withdrawals and pass-only restrictions stay with the member record if the phone link changes. Home and Passes show one card per authorized member in the selected gym. Use the Member selector on Passes to open that person’s term history.
6. Test an actual SMS, deep link, shared profile, visit, assigned workout, freeze, renewal, and withdrawal against staging. Compare Gymatrix owner API latency before and during a forecast-peak load test. Verify logs redact member identifiers and credentials, and verify backup restoration. To stop a pilot, remove its organization from the Gymatrix enablement list and restart the backend with the updated configuration.

Passes are for display. Member-paid renewals and paid shop checkout remain later releases in [the integration plan](plan.md).

## Integration tests

Build the Gymatrix backend first. Run `npm --prefix ../beyond-api test` with `BEYOND_TEST_DATABASE_URL` pointing to a disposable PostgreSQL server with permission to create test databases. The test applies both migration sets to fresh databases, exercises real Gymatrix queries with a fake SMS adapter, and drops its test databases.

## Cloudflare Pages and app updates

Connect this repository to Cloudflare Pages. Set the production branch to `main`, the build command to `npm run build`, and the output directory to `out`. The build writes `out/app-version.json` with the release number compiled into the app. Pages serves the manifest with `no-store` and caches fingerprinted Next.js assets for one year. If your custom domain uses a cache override, exclude `/app-version.json` and let HTML revalidate. [Cloudflare Pages static Next.js setup](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/)

- **Regular release** — Deploy with `APP_UPDATE_REQUIRED` unset or set to `false`. Older tabs offer **Update now** or **Later** after checking the manifest.
- **Required release** — Set the Cloudflare Pages build variable `APP_UPDATE_REQUIRED=true` and deploy. Older tabs must refresh before continuing.
- **Keep a minimum version after a required release** — Copy that deployment's `release` value from `/app-version.json` into `APP_MIN_SUPPORTED_RELEASE` and reset `APP_UPDATE_REQUIRED` to `false`. Future releases can then be optional for browsers already on the minimum release. Deploy a fresh build when rolling back code so its release number advances.

The app checks on load, when returning to a tab, and every five minutes while visible. Members can also open **Profile → Check for updates**. Refreshing keeps their saved browser data. Browsers begin checking once they first load a build with this feature.

## Artwork

The built-in ImageGen tool created the source artwork for [public/assets](public/assets). The prompt set requested editorial gym photography for the sign-in portrait, membership cards and workout covers, a transparent strip of five lime-and-graphite 3D navigation icons, and a three-tile studio product shoot for the shaker, whey protein, and resistance bands. The app uses cropped, compressed WebP assets.
