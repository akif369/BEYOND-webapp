import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import Fastify, { LogController, type FastifyRequest } from "fastify";
import cookie from "@fastify/cookie";
import postgres from "postgres";
import { z } from "zod";
import { gymConnections, memberData, pass, phoneNumber, visit, workout } from "../lib/member-api-contract";
import type { Config } from "./config";
import type { Sms } from "./sms";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const token = () => randomBytes(32).toString("base64url");
const tokenPattern = /^[a-zA-Z0-9_-]{43}$/;
const cursorSchema = z.object({ time: z.iso.datetime({ offset: true }), id: z.uuid() });
const loopbackAliases = ["localhost", "127.0.0.1"];
class ApiError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}

export async function buildApp(config: Config, sms: Sms) {
  const secure = config.NODE_ENV === "production";
  const postOrigins = new Set([config.APP_ORIGIN]);
  const localOrigin = new URL(config.APP_ORIGIN);
  if (config.NODE_ENV === "development" && loopbackAliases.includes(localOrigin.hostname)) {
    for (const hostname of loopbackAliases) {
      localOrigin.hostname = hostname;
      postOrigins.add(localOrigin.origin);
    }
  }
  const sessionCookie = secure ? "__Host-beyond_session" : "beyond_session";
  const challengeCookie = secure ? "__Host-beyond_challenge" : "beyond_challenge";
  const cookieOptions = { path: "/", httpOnly: true, secure, sameSite: "lax" as const };
  const app = Fastify({
    logger: config.NODE_ENV !== "test" && { level: "info" },
    logController: new LogController({ disableRequestLogging: true }),
    genReqId: () => randomUUID(),
    requestIdHeader: false,
    bodyLimit: 4096,
    requestTimeout: 15_000,
    trustProxy: config.TRUSTED_PROXIES?.split(",").map(value => value.trim()).filter(Boolean) || false,
  });
  const sql = postgres(config.DATABASE_URL, {
    max: 8, connect_timeout: 4, idle_timeout: 20, prepare: false,
    connection: { statement_timeout: 2500, idle_in_transaction_session_timeout: 5000 },
  });
  const edgeTokenHash = config.EDGE_PROXY_TOKEN && Buffer.from(hash(config.EDGE_PROXY_TOKEN), "hex");
  await app.register(cookie);
  app.addHook("onRequest", async (request, reply) => {
    reply.header("Cache-Control", "private, no-store").header("X-Request-Id", request.id);
    if (edgeTokenHash && request.url.startsWith("/api/v1/")) {
      const supplied = request.headers["x-beyond-edge-token"];
      if (typeof supplied !== "string" || !timingSafeEqual(edgeTokenHash, Buffer.from(hash(supplied), "hex"))) {
        throw new ApiError(403, "INVALID_PROXY");
      }
    }
    if (request.method === "POST" && !postOrigins.has(request.headers.origin ?? "")) {
      throw new ApiError(403, "INVALID_ORIGIN");
    }
  });
  app.addHook("onResponse", async (request, reply) => {
    request.log.info({ route: request.routeOptions.url, status: reply.statusCode, durationMs: reply.elapsedTime }, "Request completed");
  });
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) return reply.code(error.status).send({ error: error.code });
    const status = (error as { statusCode?: number }).statusCode;
    if (error instanceof z.ZodError || status === 400 || status === 413 || status === 415) {
      return reply.code(status ?? 400).send({ error: "INVALID_REQUEST" });
    }
    request.log.error({ code: (error as { code?: string }).code, route: request.routeOptions.url }, "Request failed");
    return reply.code(503).send({ error: "UNAVAILABLE" });
  });
  let upstreamRequests = 0;
  async function gymatrix(path: string, payload: unknown, requestId: string): Promise<unknown> {
    if (upstreamRequests >= 12) throw new ApiError(503, "GYMATRIX_UNAVAILABLE");
    upstreamRequests++;
    try {
      const response = await fetch(`${config.GYMATRIX_API_ORIGIN}/internal/beyond/v1/${path}`, {
        method: "POST", body: JSON.stringify(payload), redirect: "error", signal: AbortSignal.timeout(3_500),
        headers: { Authorization: `Bearer ${config.GYMATRIX_SERVICE_TOKEN}`, "Content-Type": "application/json", "X-Request-Id": requestId },
      });
      if (response.status === 404 && path.startsWith("member-data/")) return null;
      if (!response.ok) throw new Error("Upstream failed");
      return await response.json();
    } catch {
      throw new ApiError(503, "GYMATRIX_UNAVAILABLE");
    } finally {
      upstreamRequests--;
    }
  }

  async function rateLimit(tx: postgres.TransactionSql, scope: string, subject: string, windowSeconds: number, limit: number) {
    const key = createHmac("sha256", config.THROTTLE_HMAC_KEY).update(`${scope}:${subject}`).digest("hex");
    const [row] = await tx`
      INSERT INTO rate_buckets (key, window_start, hits)
      VALUES (${key}, to_timestamp(floor(extract(epoch from now()) / ${windowSeconds}) * ${windowSeconds}), 1)
      ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_buckets.hits + 1 WHERE rate_buckets.hits < ${limit}
      RETURNING hits
    `;
    if (!row) throw new ApiError(429, "TRY_LATER");
  }

  function clientIp(request: FastifyRequest) {
    const forwarded = request.headers["x-beyond-client-ip"];
    return edgeTokenHash && typeof forwarded === "string" && isIP(forwarded) ? forwarded : request.ip;
  }

  async function session(request: FastifyRequest) {
    const value = request.cookies[sessionCookie];
    if (!value || !tokenPattern.test(value)) throw new ApiError(401, "SIGN_IN_REQUIRED");
    const [row] = await sql<{ phone: string }[]>`
      SELECT phone FROM member_sessions WHERE token_hash = ${hash(value)} AND expires_at > now()
    `;
    if (!row) throw new ApiError(401, "SIGN_IN_REQUIRED");
    return row;
  }

  app.get("/health/live", async () => ({ ok: true }));
  app.get("/health/ready", async () => {
    await sql`SELECT 1 FROM member_sessions LIMIT 0`;
    return { ok: true };
  });
  app.post("/api/v1/auth/challenges", async (request, reply) => {
    const { phone } = z.object({ phone: phoneNumber }).parse(request.body);
    const challengeId = randomUUID();
    const browserToken = request.cookies[challengeCookie];
    const browser = browserToken && tokenPattern.test(browserToken) ? browserToken : token();
    await sql.begin(async tx => {
      await rateLimit(tx, "sms-ip", clientIp(request), 900, 12);
      await rateLimit(tx, "sms-phone", phone, 3600, 5);
      await rateLimit(tx, "sms-total", "all", 86400, config.SMS_DAILY_LIMIT);
      const [created] = await tx`
        INSERT INTO otp_challenges (id, phone, browser_hash, expires_at, resend_after)
        VALUES (${challengeId}, ${phone}, ${hash(browser)}, now() + interval '5 min', now() + interval '45 sec')
        ON CONFLICT (phone) DO UPDATE SET id = excluded.id, browser_hash = excluded.browser_hash,
          expires_at = excluded.expires_at, resend_after = excluded.resend_after, locked_until = '-infinity', attempts = 0,
          provider_ref = NULL, consumed_at = NULL
        WHERE otp_challenges.resend_after <= now() AND otp_challenges.locked_until <= now()
        RETURNING id
      `;
      if (!created) throw new ApiError(429, "TRY_LATER");
    });
    try {
      const reference = await sms.start(phone);
      await sql`UPDATE otp_challenges SET provider_ref = ${reference} WHERE id = ${challengeId}`;
    } catch {
      throw new ApiError(503, "SMS_UNAVAILABLE");
    }
    return reply.setCookie(challengeCookie, browser, { ...cookieOptions, maxAge: 300 }).code(202).send({ challengeId });
  });
  app.post("/api/v1/auth/challenges/:id/verify", async (request, reply) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params);
    const { code } = z.object({ code: z.string().regex(/^\d{6}$/) }).parse(request.body);
    const browser = request.cookies[challengeCookie];
    if (!browser || !tokenPattern.test(browser)) throw new ApiError(400, "INVALID_CODE");
    const challenge = await sql.begin(async tx => {
      await rateLimit(tx, "verify-ip", clientIp(request), 900, 35);
      const [row] = await tx<{ phone: string; provider_ref: string; attempts: number }[]>`
        UPDATE otp_challenges SET attempts = attempts + 1, locked_until = now() + interval '10 sec'
        WHERE id = ${id} AND browser_hash = ${hash(browser)} AND expires_at > now()
          AND provider_ref IS NOT NULL AND attempts < 5 AND consumed_at IS NULL
          AND locked_until <= now()
        RETURNING phone, provider_ref, attempts
      `;
      return row;
    });
    if (!challenge) throw new ApiError(400, "INVALID_CODE");
    let approved: boolean;
    try {
      approved = await sms.verify(challenge.provider_ref, challenge.phone, code);
    } catch {
      throw new ApiError(503, "SMS_UNAVAILABLE");
    }
    if (!approved) {
      await sql`UPDATE otp_challenges SET locked_until = now()
        WHERE id = ${id} AND attempts = ${challenge.attempts}`;
      throw new ApiError(400, "INVALID_CODE");
    }
    const nextSession = token();
    const oldSession = request.cookies[sessionCookie];
    await sql.begin(async tx => {
      const [used] = await tx`
        UPDATE otp_challenges SET consumed_at = now(), provider_ref = NULL
        WHERE id = ${id} AND consumed_at IS NULL AND expires_at > now() AND attempts = ${challenge.attempts}
        RETURNING phone
      `;
      if (!used) throw new ApiError(400, "INVALID_CODE");
      if (oldSession && tokenPattern.test(oldSession)) {
        await tx`DELETE FROM member_sessions WHERE token_hash = ${hash(oldSession)}`;
      }
      await tx`INSERT INTO member_sessions VALUES (${hash(nextSession)}, ${challenge.phone}, now() + interval '24 hours')`;
    });
    return reply.setCookie(sessionCookie, nextSession, { ...cookieOptions, maxAge: 86400 })
      .clearCookie(challengeCookie, cookieOptions).code(204).send();
  });
  app.post("/api/v1/auth/logout", async (request, reply) => {
    const value = request.cookies[sessionCookie];
    if (value && tokenPattern.test(value)) await sql`DELETE FROM member_sessions WHERE token_hash = ${hash(value)}`;
    return reply.clearCookie(sessionCookie, cookieOptions).clearCookie(challengeCookie, cookieOptions).code(204).send();
  });
  app.get("/api/v1/me", async request => {
    const { phone } = await session(request);
    const { include } = z.object({ include: z.literal("passes").optional() }).parse(request.query);
    const matches = gymConnections.parse(await gymatrix("connections", { phone, includePasses: include === "passes" }, request.id));
    if (!matches.length) return { connections: [] };
    const references = await sql.begin(async tx => {
      const values = matches.map(match => ({ organization_id: match.organizationId, member_id: match.memberId }));
      await tx`INSERT INTO connection_references ${tx(values, "organization_id", "member_id")} ON CONFLICT DO NOTHING`;
      return tx<{ id: string; organization_id: string; member_id: string }[]>`
        SELECT r.id, r.organization_id, r.member_id FROM connection_references r
        JOIN unnest(${tx.array(matches.map(match => match.organizationId))}::uuid[],
          ${tx.array(matches.map(match => match.memberId))}::uuid[]) AS matches(org, member)
        ON r.organization_id = matches.org AND r.member_id = matches.member
      `;
    });
    return { connections: matches.flatMap(({ organizationId, memberId, ...display }) => {
      const ref = references.find(row => row.organization_id === organizationId && row.member_id === memberId);
      const gymId = createHmac("sha256", config.THROTTLE_HMAC_KEY).update("gym:" + organizationId).digest("base64url");
      return ref ? [{ id: ref.id, gymId, ...display }] : [];
    }) };
  });

  async function connectionData(request: FastifyRequest, resource: string, filters?: { before?: z.infer<typeof cursorSchema>; passId?: string; after?: string }) {
    const { phone } = await session(request);
    const { id } = z.object({ id: z.uuid() }).parse(request.params);
    const [ref] = await sql<{ organization_id: string; member_id: string }[]>`
      SELECT organization_id, member_id FROM connection_references WHERE id = ${id}
    `;
    if (!ref) throw new ApiError(404, "NOT_FOUND");
    const data = await gymatrix(`member-data/${resource}`, {
      phone, organizationId: ref.organization_id, memberId: ref.member_id, ...filters,
    }, request.id);
    if (data === null) throw new ApiError(404, "NOT_FOUND");
    return data;
  }

  app.get("/api/v1/connections/:id/passes", async request =>
    memberData(pass).parse(await connectionData(request, "passes")));
  app.get("/api/v1/connections/:id/pass-history", async request => {
    const filters = z.object({ after: z.uuid().optional() }).parse(request.query);
    const result = memberData(pass).parse(await connectionData(request, "pass-history", filters));
    const items = result.items.slice(0, 30);
    return { asOf: result.asOf, items, next: result.items.length > 30 ? items[29].id : null };
  });
  app.get("/api/v1/connections/:id/passes/:passId", async request => {
    const { passId } = z.object({ passId: z.uuid() }).parse(request.params);
    const result = memberData(pass).parse(await connectionData(request, "passes", { passId }));
    const match = result.items.find(item => item.id === passId);
    if (!match) throw new ApiError(404, "NOT_FOUND");
    return { asOf: result.asOf, item: match };
  });
  app.get("/api/v1/connections/:id/workouts", async request =>
    memberData(workout).parse(await connectionData(request, "workouts")));
  app.get("/api/v1/connections/:id/attendance", async request => {
    const { cursor } = z.object({ cursor: z.string().max(192).optional() }).parse(request.query);
    let before: z.infer<typeof cursorSchema> | undefined;
    if (cursor) {
      try {
        before = cursorSchema.parse(JSON.parse(Buffer.from(cursor, "base64url").toString()));
      } catch {
        throw new ApiError(400, "INVALID_REQUEST");
      }
    }
    const result = memberData(visit).parse(await connectionData(request, "attendance", { before }));
    const items = result.items.slice(0, 25);
    const last = items.at(-1);
    const nextCursor = last && result.items.length > 25
      ? Buffer.from(JSON.stringify({ time: last.checkInAt, id: last.id })).toString("base64url") : null;
    return { asOf: result.asOf, items, nextCursor };
  });

  async function cleanup() {
    try {
      await sql`DELETE FROM otp_challenges WHERE id IN (SELECT id FROM otp_challenges WHERE expires_at < now() LIMIT 1000)`;
      await sql`DELETE FROM member_sessions WHERE token_hash IN (SELECT token_hash FROM member_sessions WHERE expires_at < now() LIMIT 1000)`;
      await sql`DELETE FROM rate_buckets WHERE (key, window_start) IN (
        SELECT key, window_start FROM rate_buckets WHERE window_start < now() - interval '2 days' LIMIT 1000
      )`;
    } catch {
      app.log.warn("Expired member records could not be removed");
    }
  }
  const sweeper = setInterval(() => void cleanup(), 60_000).unref();
  app.addHook("onClose", async () => {
    clearInterval(sweeper);
    await sql.end({ timeout: 5 });
  });
  return app;
}
