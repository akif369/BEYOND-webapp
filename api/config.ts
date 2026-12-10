import { z } from "zod";

const optionalCredential = (schema: z.ZodString) => z.preprocess(value => value === "" ? undefined : value, schema.optional());
const env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5001),
  HOST: z.string().default("127.0.0.1"),
  APP_ORIGIN: z.url(),
  DATABASE_URL: z.string().min(1),
  GYMATRIX_API_ORIGIN: z.url(),
  GYMATRIX_SERVICE_TOKEN: z.string().min(32),
  THROTTLE_HMAC_KEY: z.string().min(32),
  TRUSTED_PROXIES: z.string().optional(),
  EDGE_PROXY_TOKEN: z.string().min(32).optional(),
  OTP_DELIVERY: z.enum(["twilio", "console"]).default("twilio"),
  TWILIO_ACCOUNT_SID: optionalCredential(z.string().regex(/^AC[a-f0-9]{32}$/i)),
  TWILIO_AUTH_TOKEN: optionalCredential(z.string().min(1)),
  TWILIO_VERIFY_SERVICE_SID: optionalCredential(z.string().regex(/^VA[a-f0-9]{32}$/i)),
  SMS_DAILY_LIMIT: z.coerce.number().int().positive().default(250),
});

export function readConfig(source: NodeJS.ProcessEnv = process.env) {
  const config = env.parse(source);
  const app = new URL(config.APP_ORIGIN);
  const gym = new URL(config.GYMATRIX_API_ORIGIN);
  const production = config.NODE_ENV === "production";
  if (app.origin !== config.APP_ORIGIN || gym.origin !== config.GYMATRIX_API_ORIGIN) {
    throw new Error("APP_ORIGIN and GYMATRIX_API_ORIGIN must be origins without paths or trailing slashes");
  }
  if (production && (app.protocol !== "https:" || gym.protocol !== "https:")) {
    throw new Error("Production app and Gymatrix origins require HTTPS");
  }
  if (!["http:", "https:"].includes(gym.protocol) || !["http:", "https:"].includes(app.protocol)) {
    throw new Error("App and Gymatrix origins require HTTP or HTTPS");
  }
  if (config.OTP_DELIVERY === "console" && (config.NODE_ENV !== "development"
    || !["localhost", "127.0.0.1", "[::1]"].includes(app.hostname)
    || !["http://gymatrix:5000", "http://host.docker.internal:5000"].includes(gym.origin))) {
    throw new Error("Console OTP requires the local Docker development stack");
  }
  if (config.OTP_DELIVERY === "twilio" && config.NODE_ENV !== "test"
    && (!config.TWILIO_ACCOUNT_SID || !config.TWILIO_AUTH_TOKEN || !config.TWILIO_VERIFY_SERVICE_SID)) {
    throw new Error("Twilio Verify credentials are required");
  }
  return config;
}

export type Config = ReturnType<typeof readConfig>;
