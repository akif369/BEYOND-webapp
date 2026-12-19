// One-command production deployment of the whole BeyondMatrix stack:
// PostgreSQL, migrations, API, sync worker and the web container.
//
//   npm run deploy                 create/check .env.production, build and start
//   npm run deploy -- ps           any other docker compose command, e.g. logs -f api, down
//
// The first run writes .env.production with generated secrets and stops so
// you can fill in the Gymatrix and Twilio settings.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const envFile = process.env.BEYOND_ENV_FILE ?? ".env.production";
const envPath = new URL(envFile, new URL("../", import.meta.url));
const secret = () => randomBytes(32).toString("hex");

if (!existsSync(envPath)) {
  writeFileSync(envPath, `# BeyondMatrix production settings. Keep this file private and backed up:
# changing BEYOND_DB_PASSWORD or THROTTLE_HMAC_KEY later breaks the existing database and sessions.
BEYOND_NODE_ENV=production

# Either set DOMAIN to serve HTTPS directly on ports 80/443 (automatic certificates),
# or leave it empty and put your own HTTPS proxy in front of 127.0.0.1:WEB_PORT.
DOMAIN=
# Exact browser origin. Defaults to https://DOMAIN when DOMAIN is set.
APP_ORIGIN=
WEB_PORT=3001
# CIDR ranges of your own proxy or CDN in front of WEB_PORT (not needed with DOMAIN).
TRUSTED_PROXY_RANGES=private_ranges

# Generated secrets.
BEYOND_DB_PASSWORD=${secret()}
THROTTLE_HMAC_KEY=${secret()}
EDGE_PROXY_TOKEN=${secret()}

# Private HTTPS origin of the Gymatrix backend, and the same value as its BEYOND_SERVICE_TOKEN.
GYMATRIX_API_ORIGIN=
GYMATRIX_SERVICE_TOKEN=
# Total Gymatrix request budget shared by all API and worker replicas.
GYMATRIX_MAX_RPS=24
GYMATRIX_FRESH_SECONDS=30
GYMATRIX_PHONE_CALLS_PER_MINUTE=20

# Sign-in codes: whatsapp (Meta Cloud API) or twilio (SMS).
OTP_DELIVERY=whatsapp
# WhatsApp Cloud API: a permanent system-user token and the sending phone number ID.
WHATSAPP_ACCESS_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_GRAPH_API_VERSION=v27.0
WHATSAPP_TEMPLATE_LANGUAGE=en
# Approved Authentication template with a copy-code button.
WHATSAPP_OTP_TEMPLATE=beyondmatrix_sign_in_code_v1
# Approved Utility template: {{1}} product, {{2}} quantity, {{3}} total. Empty sends none.
WHATSAPP_SHOP_REQUEST_TEMPLATE=

# Twilio Verify, only for OTP_DELIVERY=twilio.
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_VERIFY_SERVICE_SID=
SMS_DAILY_LIMIT=250
MEMBER_READS_PER_MINUTE=120
`, { flag: "wx", mode: 0o600 });
  console.log(`Created ${envFile} with generated secrets.`);
  console.log("Fill in DOMAIN or APP_ORIGIN, the Gymatrix settings and the WhatsApp settings, then run `npm run deploy` again.");
  process.exit(1);
}

const settings = parseEnv(readFileSync(envPath, "utf8"));
const command = process.argv.slice(2);
const starting = !command.length || command[0] === "up";
const domain = settings.DOMAIN?.trim();
const environment = { ...process.env };
if (domain && !settings.APP_ORIGIN) environment.APP_ORIGIN = `https://${domain}`;

if (starting) {
  const problems = [];
  const value = name => (environment[name] ?? settings[name] ?? "").trim();
  const httpsOrigin = name => {
    try {
      const url = new URL(value(name));
      if (url.protocol !== "https:" || url.origin !== value(name)) problems.push(`${name} must be a bare https:// origin with no path`);
    } catch {
      problems.push(`${name} is required (a bare https:// origin)`);
    }
  };
  if (settings.BEYOND_NODE_ENV !== "production") problems.push("BEYOND_NODE_ENV must be production");
  if (domain && !/^[a-z0-9.-]+$/i.test(domain)) problems.push("DOMAIN must be a hostname such as members.example.com");
  httpsOrigin("APP_ORIGIN");
  httpsOrigin("GYMATRIX_API_ORIGIN");
  for (const name of ["BEYOND_DB_PASSWORD", "THROTTLE_HMAC_KEY", "EDGE_PROXY_TOKEN", "GYMATRIX_SERVICE_TOKEN"]) {
    if (value(name).length < 32) problems.push(`${name} must be at least 32 characters`);
  }
  const delivery = value("OTP_DELIVERY") || "whatsapp";
  const otpSettings = {
    whatsapp: ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_OTP_TEMPLATE"],
    twilio: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_VERIFY_SERVICE_SID"],
  }[delivery];
  if (!otpSettings) problems.push("OTP_DELIVERY must be whatsapp or twilio");
  for (const name of otpSettings ?? []) {
    if (!value(name)) problems.push(`${name} is required for ${delivery} sign-in codes`);
  }
  if (value("WHATSAPP_SHOP_REQUEST_TEMPLATE") && !(value("WHATSAPP_ACCESS_TOKEN") && value("WHATSAPP_PHONE_NUMBER_ID"))) {
    problems.push("WHATSAPP_SHOP_REQUEST_TEMPLATE needs WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID");
  }
  if (problems.length) {
    console.error(`Fix ${envFile} before deploying:\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
}

const files = ["-f", "compose.yaml", ...(domain ? ["-f", "compose.https.yaml"] : [])];
const result = spawnSync("docker", [
  "compose", "--env-file", envFile, ...files,
  ...(command.length ? command : ["up", "--build", "--detach", "--wait", "--remove-orphans"]),
], { cwd: root, stdio: "inherit", env: environment });
if (result.error) throw result.error;
if (starting && result.status === 0 && !command.length) {
  console.log(`BeyondMatrix is running at ${environment.APP_ORIGIN ?? settings.APP_ORIGIN}`
    + (domain ? "" : ` (proxy it to http://127.0.0.1:${settings.WEB_PORT || 3001})`));
}
process.exitCode = result.status ?? 1;
