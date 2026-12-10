import { z } from "zod";
import type { Config } from "./config";

export interface Sms {
  start(phone: string): Promise<string>;
  verify(reference: string, phone: string, code: string): Promise<boolean>;
}

export function twilioVerify(config: Config): Sms {
  const auth = Buffer.from(`${config.TWILIO_ACCOUNT_SID}:${config.TWILIO_AUTH_TOKEN}`).toString("base64");
  const base = `https://verify.twilio.com/v2/Services/${config.TWILIO_VERIFY_SERVICE_SID}`;
  const responseSchema = z.object({ sid: z.string(), status: z.string(), to: z.string() });
  function post(path: string, body: Record<string, string>) {
    return fetch(base + path, {
      method: "POST", body: new URLSearchParams(body), headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(5_000), redirect: "error",
    });
  }
  return {
    async start(phone) {
      const response = await post("/Verifications", { To: phone, Channel: "sms" });
      if (!response.ok) throw new Error("SMS_PROVIDER_UNAVAILABLE");
      const result = responseSchema.parse(await response.json());
      if (result.status !== "pending" || result.to !== phone) throw new Error("SMS_PROVIDER_UNAVAILABLE");
      return result.sid;
    },
    async verify(reference, phone, code) {
      const response = await post("/VerificationCheck", { VerificationSid: reference, Code: code });
      if (response.status === 404 || response.status === 429) return false;
      if (!response.ok) throw new Error("SMS_PROVIDER_UNAVAILABLE");
      const result = responseSchema.parse(await response.json());
      return result.status === "approved" && result.sid === reference && result.to === phone;
    },
  };
}
