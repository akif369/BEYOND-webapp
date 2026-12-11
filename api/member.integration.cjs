const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { test } = require("node:test");
const { resolve, extname, sep } = require("node:path");
const { readFile } = require("node:fs/promises");
const Fastify = require("fastify");
const postgres = require("postgres");
const { buildApp } = require("../api-dist/api/app");
const { migrate } = require("../api-dist/api/migrate");

const server = process.env.BEYOND_TEST_DATABASE_URL;
test("verified sessions read live, authorized Gymatrix data", { skip: !server }, async () => {
  const postgresAdmin = postgres(server, { max: 1 });
  const backend = resolve(process.env.GYMATRIX_TEST_BACKEND ?? "../../gymatrix/backend");
  const runId = randomUUID().replaceAll("-", "");
  const gymDb = `beyond_test_gym_${runId}`;
  const memberDb = `beyond_test_app_${runId}`;
  const gymUrl = new URL(server);
  const memberUrl = new URL(server);
  gymUrl.pathname = "/" + gymDb;
  memberUrl.pathname = "/" + memberDb;
  const gym = Fastify();
  let offline = false;
  gym.addHook("onRequest", async (req, reply) => {
    if (offline && req.url.startsWith("/internal/")) return reply.code(503).send({});
  });
  let app;
  let db;
  let beyond;
  const org = randomUUID(), otherOrg = randomUUID(), member = randomUUID(), dependent = randomUUID(), friend = randomUUID(), otherMember = randomUUID();
  const inPilot = "+919876500011", outsidePilot = "+919876500012";
  const web = await serveStaticTestSite(() => app);
  const origin = `http://127.0.0.1:${web.address().port}`;
  const serviceToken = randomUUID() + randomUUID();
  try {
    await postgresAdmin`CREATE DATABASE ${postgresAdmin(gymDb)}`;
    await postgresAdmin`CREATE DATABASE ${postgresAdmin(memberDb)}`;
    db = postgres(gymUrl.href, { onnotice: () => {} });
    beyond = postgres(memberUrl.href);
    process.env.DATABASE_URL = gymUrl.href;
    process.env.JWT_ACCESS_SECRET = randomUUID();
    process.env.JWT_REFRESH_SECRET = randomUUID();
    process.env.NODE_ENV = "test";
    process.env.BEYOND_SERVICE_TOKEN = serviceToken;
    process.env.BEYOND_ENABLED_ORGANIZATIONS = org;
    const { drizzle } = require(resolve(backend, "node_modules/drizzle-orm/postgres-js/index.cjs"));
    const { migrate: migrateGym } = require(resolve(backend, "node_modules/drizzle-orm/postgres-js/migrator.cjs"));
    await migrateGym(drizzle(db), { migrationsFolder: resolve(backend, "src/db/migrations") });
    await migrate(memberUrl.href);
    await migrate(memberUrl.href);
    const { beyondRoutes } = require(resolve(backend, "dist/modules/beyond/beyond.routes"));
    const { beyondGrantRoutes } = require(resolve(backend, "dist/modules/beyond/beyond-grants"));
    const { registerErrorHandler } = require(resolve(backend, "dist/common/errors/errorHandler"));
    await gym.register(require(resolve(backend, "node_modules/@fastify/jwt")), { secret: process.env.JWT_ACCESS_SECRET });
    registerErrorHandler(gym);
    await gym.register(beyondRoutes, { prefix: "/internal/beyond/v1" });
    await gym.register(beyondGrantRoutes, { prefix: "/members" });
    const gymOrigin = await gym.listen({ host: "127.0.0.1", port: 0 });
    await db`INSERT INTO organizations (id, name, slug) VALUES (${org}, 'Pilot Gym', 'pilot'), (${otherOrg}, 'Other Gym', 'other')`;
    const branch = randomUUID(), owner = randomUUID(), ownerSession = randomUUID();
    await db`INSERT INTO branches (id, organization_id, name) VALUES (${branch}, ${org}, 'Main')`;
    await db`INSERT INTO users (id, organization_id, branch_id, email, password_hash, role, first_name, last_name)
      VALUES (${owner}, ${org}, ${branch}, 'owner@example.test', 'unused', 'ORGANIZATION_OWNER', 'Gym', 'Owner')`;
    await db`INSERT INTO user_sessions (id, user_id, refresh_token_hash, expires_at)
      VALUES (${ownerSession}, ${owner}, ${ownerSession}, now() + interval '1 hour')`;
    const ownerToken = gym.jwt.sign({
      userId: owner, orgId: org, branchId: branch, sessionId: ownerSession, role: "ORGANIZATION_OWNER", email: "owner@example.test",
    });
    await db`INSERT INTO members (id, organization_id, first_name, last_name, phone, join_date) VALUES
      (${member}, ${org}, 'Ravi', 'Member', ${inPilot}, current_date),
      (${otherMember}, ${otherOrg}, 'Hidden', 'Member', ${outsidePilot}, current_date)`;
    await db`INSERT INTO members (id, organization_id, first_name, last_name, phone, join_date, primary_member_id, phone_relationship)
      VALUES (${dependent}, ${org}, 'Asha', 'Member', ${inPilot}, current_date, ${member}, 'FAMILY'),
             (${friend}, ${org}, 'Dev', 'Member', ${inPilot}, current_date, ${member}, 'FRIEND')`;
    const [term] = await db`INSERT INTO member_memberships
      (member_id, organization_id, plan_name, status, start_at, expires_at, timezone)
      VALUES (${member}, ${org}, 'Monthly', 'ACTIVE', now() - interval '1 day', now() + interval '5 days', 'Asia/Kolkata') RETURNING id`;
    await db`INSERT INTO member_memberships
      (member_id, organization_id, plan_name, status, start_at, expires_at, timezone)
      VALUES (${dependent}, ${org}, 'Family monthly', 'ACTIVE', now() - interval '1 day', now() + interval '20 days', 'Asia/Kolkata'),
             (${friend}, ${org}, 'Friend monthly', 'ACTIVE', now() - interval '1 day', now() + interval '25 days', 'Asia/Kolkata')`;
    await db`INSERT INTO attendance_logs (organization_id, member_id, member_name, check_in_at)
      SELECT ${org}, ${member}, 'Ravi Member', now() - x * interval '1 day' FROM generate_series(1, 26) x`;
    const [template] = await db`INSERT INTO workout_templates (organization_id, name)
      VALUES (${org}, 'Strength') RETURNING id`;
    await db`INSERT INTO workout_assignments (template_id, member_id) VALUES (${template.id}, ${member})`;
    const sms = {
      async start(phone) { return "verification:" + phone; },
      async verify(reference, phone, code) { return reference === "verification:" + phone && code === "421739"; },
    };
    const appConfigKey = randomUUID();
    app = await buildApp({
      NODE_ENV: "test", APP_ORIGIN: origin, DATABASE_URL: memberUrl.href,
      GYMATRIX_API_ORIGIN: gymOrigin, GYMATRIX_SERVICE_TOKEN: serviceToken,
      THROTTLE_HMAC_KEY: appConfigKey, SMS_DAILY_LIMIT: 10,
    }, sms);
    const cookieHeader = (response, name) => response.cookies.find(item => item.name === name)?.value;
    async function signIn(phone) {
      const challenge = await app.inject({ method: "POST", url: "/api/v1/auth/challenges", headers: { origin }, payload: { phone } });
      assert.equal(challenge.statusCode, 202, challenge.body);
      const url = `/api/v1/auth/challenges/${challenge.json().challengeId}/verify`;
      const cookies = { beyond_challenge: cookieHeader(challenge, "beyond_challenge") };
      const wrongBrowser = await app.inject({ method: "POST", url, headers: { origin }, payload: { code: "421739" } });
      assert.equal(wrongBrowser.statusCode, 400);
      const checks = await Promise.all([1, 2].map(() => app.inject({
        method: "POST", url, headers: { origin }, payload: { code: "421739" }, cookies,
      })));
      const success = checks.find(check => check.statusCode === 204);
      assert.ok(success, checks.map(check => check.body).join(", "));
      assert.equal(checks.filter(check => check.statusCode === 204).length, 1);
      return { beyond_session: cookieHeader(success, "beyond_session") };
    }
    const denied = await gym.inject({ method: "POST", url: "/internal/beyond/v1/connections", payload: { phone: inPilot } });
    assert.equal(denied.statusCode, 401);
    const csrf = await app.inject({ method: "POST", url: "/api/v1/auth/challenges", payload: { phone: inPilot } });
    assert.equal(csrf.statusCode, 403);
    const cookies = await signIn(inPilot);
    const get = (url, identity = cookies) => app.inject({ url: `/api/v1${url}`, cookies: identity });
    const me = await get("/me");
    assert.equal(me.statusCode, 200, me.body);
    assert.equal(me.json().connections.length, 3);
    assert.ok(me.json().connections.every(item => item.passOnly === false));
    const connection = me.json().connections.find(item => item.relationship === "PRIMARY");
    assert.equal(connection.displayName, "Ravi Member");
    assert.equal(connection.relationship, "PRIMARY");
    assert.equal(connection.effectivePass, undefined);
    const base = `/connections/${connection.id}`;
    const passes = await get(base + "/passes");
    assert.equal(passes.statusCode, 200, passes.body);
    assert.equal(passes.json().items[0].effective, true);
    assert.equal(passes.json().items[0].status, "ACTIVE");
    assert.equal(passes.headers["cache-control"], "private, no-store");
    await db`UPDATE member_memberships SET status = 'FROZEN' WHERE id = ${term.id}`;
    const frozen = await get(base + "/passes/" + term.id);
    assert.equal(frozen.json().item.status, "FROZEN");
    await db`UPDATE member_memberships SET status = 'ACTIVE' WHERE id = ${term.id}`;
    await db`INSERT INTO member_memberships
      (member_id, organization_id, plan_name, status, start_at, expires_at, timezone)
      SELECT member_id, organization_id, 'Renewal', 'ACTIVE', expires_at, expires_at + interval '30 days', timezone
      FROM member_memberships WHERE id = ${term.id}`;
    const renewed = (await get(base + "/passes")).json().items;
    assert.equal(renewed[0].id, term.id);
    assert.ok(Date.parse(renewed[0].coverageEnd) > Date.parse(renewed[0].expiresAt));
    assert.equal(renewed[1].status, "PENDING");
    const primaryOverview = (await get("/me?include=passes")).json().connections.find(item => item.id === connection.id);
    assert.deepEqual(primaryOverview.effectivePass, renewed[0]);
    const visits = (await get(base + "/attendance")).json();
    assert.equal(visits.items.length, 25);
    const lastVisit = (await get(base + "/attendance?cursor=" + visits.nextCursor)).json();
    assert.equal(lastVisit.items.length, 1);
    assert.equal(lastVisit.nextCursor, null);
    assert.equal((await get(base + "/workouts")).json().items[0].name, "Strength");
    const outsider = await signIn(outsidePilot);
    assert.deepEqual((await get("/me", outsider)).json().connections, []);
    assert.equal((await get(base + "/passes", outsider)).statusCode, 404);
    const ownerHeaders = { authorization: `Bearer ${ownerToken}` };
    const reviewPath = `/members/${member}/beyond-access?linked=1`;
    const review = () => gym.inject({ url: reviewPath, headers: ownerHeaders });
    const defaultAccess = await review();
    assert.equal(defaultAccess.statusCode, 200, defaultAccess.body);
    assert.equal(defaultAccess.headers["cache-control"], "private, no-store");
    assert.deepEqual(defaultAccess.json().linkedMembers.map(({ id, scope }) => [id, scope]), [[dependent, "FULL"], [friend, "FULL"]]);
    const friendConnection = me.json().connections.find(item => item.relationship === "FRIEND");
    const sharedBase = `/connections/${friendConnection.id}`;
    assert.equal((await get(sharedBase + "/attendance")).statusCode, 200);
    assert.equal((await get(sharedBase + "/workouts")).statusCode, 200);
    assert.ok((await gym.inject({ url: reviewPath })).statusCode >= 400);
    const updateGrant = (granted, memberId = dependent, passOnly = false, expectedPrimaryMemberId) => gym.inject({
      method: "PUT", url: `/members/${memberId}/${passOnly ? "beyond-pass-access" : "beyond-access"}`,
      headers: ownerHeaders, payload: { granted, expectedPrimaryMemberId },
    });
    assert.equal((await updateGrant(true, friend, true, otherMember)).statusCode, 409);
    assert.equal((await updateGrant(true, friend, true, member)).statusCode, 204);
    assert.deepEqual((await review()).json().linkedMembers.map(item => item.scope), ["FULL", "PASSES"]);
    const overview = (await get("/me?include=passes")).json().connections;
    assert.equal(overview.length, 3);
    assert.ok(overview.every(item => item.gymId === connection.gymId && item.effectivePass.effective));
    assert.deepEqual(overview.map(item => item.relationship).sort(), ["FAMILY", "FRIEND", "PRIMARY"]);
    const shared = overview.find(item => item.relationship === "FRIEND");
    assert.equal(shared.passOnly, true);
    assert.equal(shared.effectivePass.plan, "Friend monthly");
    assert.equal((await get(sharedBase + "/attendance")).statusCode, 404);
    assert.equal((await get(sharedBase + "/workouts")).statusCode, 404);
    assert.equal((await get(sharedBase + "/passes/" + term.id)).statusCode, 404);
    assert.equal((await get(sharedBase + "/passes/" + shared.effectivePass.id)).statusCode, 200);
    const grantState = await gym.inject({ url: `/members/${friend}/beyond-access`, headers: { authorization: `Bearer ${ownerToken}` } });
    assert.equal(grantState.json().scope, "PASSES");
    await db`INSERT INTO member_memberships (member_id, organization_id, plan_name, status, start_at, expires_at, timezone)
      SELECT ${friend}, ${org}, 'Past term', 'EXPIRED', now() - (x + 1) * interval '2 days',
        now() - x * interval '2 days', 'Asia/Kolkata' FROM generate_series(1,31) x`;
    const history = (await get(sharedBase + "/pass-history")).json();
    assert.equal(history.items.length, 30);
    const older = (await get(sharedBase + "/pass-history?after=" + history.next)).json();
    assert.equal(older.items.length, 2);
    assert.equal(older.next, null);
    assert.equal(new Set([...history.items, ...older.items].map(item => item.id)).size, 32);
    assert.ok(history.items.every(item => item.memberNumber === shared.memberNumber));
    const delegated = (await get("/me")).json().connections.find(item => item.displayName === "Asha Member");
    assert.ok(delegated);
    const delegatedPath = `/connections/${delegated.id}/passes`;
    assert.equal((await get(delegatedPath)).statusCode, 200);
    assert.equal((await updateGrant(false)).statusCode, 204);
    assert.equal((await updateGrant(false)).statusCode, 204);
    assert.equal((await get(delegatedPath)).statusCode, 404);
    assert.equal((await get("/me?include=passes")).json().connections.length, 2);
    assert.deepEqual((await review()).json().linkedMembers.map(item => item.scope), [null, "PASSES"]);
    assert.equal((await updateGrant(true)).statusCode, 204);
    if (process.env.BEYOND_TEST_CHROME) {
      await beyond`UPDATE otp_challenges SET resend_after = now(), locked_until = now() WHERE phone = ${inPilot}`;
      await smokeBrowser({ origin, backend, connectionId: connection.id, passId: term.id, phone: inPilot, setOffline: value => { offline = value; } });
    }
    assert.equal((await updateGrant(false, friend)).statusCode, 204);
    assert.equal((await get(sharedBase + "/pass-history")).statusCode, 404);
    assert.equal((await get(sharedBase + "/passes/" + shared.effectivePass.id)).statusCode, 404);
    await db`UPDATE members SET phone_relationship = 'OTHER' WHERE id = ${friend}`;
    assert.equal((await get(sharedBase + "/workouts")).statusCode, 404);
    assert.equal((await updateGrant(true, friend)).statusCode, 204);
    assert.equal((await get(sharedBase + "/workouts")).statusCode, 200);
    await db`UPDATE members SET phone = '+919876500015', primary_member_id = NULL, phone_relationship = NULL WHERE id = ${dependent}`;
    assert.equal((await get(delegatedPath)).statusCode, 404);
    assert.equal((await db`SELECT member_id FROM beyond_delegated_access WHERE member_id = ${dependent}`).length, 0);
    const { gymMirror } = require("../api-dist/api/gym-mirror");
    const worker = gymMirror(memberUrl.href, async (path, payload) => {
      const result = await gym.inject({ method:"POST", url:"/internal/beyond/v1/"+path, payload,
        headers:{authorization:"Bearer "+serviceToken} });
      if (result.statusCode === 404) return null;
      assert.equal(result.statusCode,200,result.body);
      return result.json();
    }, appConfigKey);
    try {
      await beyond`UPDATE gym_snapshots SET attempted_at=now()-interval '10 minutes'`;
      await worker.tick();
      assert.ok((await beyond`SELECT 1 FROM gym_resource_pages WHERE phone=${inPilot} AND connection_id=${connection.id} AND resource='pass-history'`).length);
    } finally { await worker.close(); }
    const fresh = (await get("/me?include=passes")).json();
    await get(base + "/workouts");
    offline = true;
    const cached = (await get("/me?include=passes")).json();
    assert.equal(cached.offline, true);
    assert.deepEqual(cached.connections, fresh.connections);
    assert.equal((await get(base + "/workouts")).json().items[0].name, "Strength");
    assert.equal((await get(base + "/passes/" + term.id)).json().item.id, term.id);
    assert.equal((await get(base + "/workouts", outsider)).statusCode, 404);
    const post = (url, payload) => app.inject({method:"POST", url:"/api/v1"+url, cookies, headers:{origin}, payload});
    const order = {id:randomUUID(), productId:"shaker", quantity:2};
    assert.equal((await post("/shop/requests",order)).statusCode,204);
    assert.equal((await post("/shop/requests",order)).statusCode,204);
    assert.equal((await get("/shop")).json().requests.filter(item => item.id === order.id).length,1);
    assert.equal((await get("/shop",outsider)).json().requests.length,0);
    assert.equal((await post("/training",{id:randomUUID(),name:"Walk",minutes:30})).statusCode,204);
    assert.equal((await get("/training")).json().sessions[0].name,"Walk");
    await beyond`UPDATE gym_snapshots SET synced_at=now()-interval '16 minutes' WHERE phone=${inPilot}`;
    assert.equal((await get("/me?include=passes")).json().connections.length,1);
    offline = false;
    await new Promise(resolve => setTimeout(resolve,5100));
    assert.equal((await get("/me?include=passes")).json().offline,false);
    assert.equal((await app.inject({ method: "POST", url: "/api/v1/auth/logout", headers: { origin }, cookies })).statusCode, 204);
    assert.equal((await get("/me")).statusCode, 401);
  } finally {
    await app?.close();
    await gym.close();
    web.close();
    if (db) await require(resolve(backend, "dist/db")).closeDatabaseConnection();
    await db?.end();
    await beyond?.end();
    await postgresAdmin`DROP DATABASE IF EXISTS ${postgresAdmin(gymDb)}`;
    await postgresAdmin`DROP DATABASE IF EXISTS ${postgresAdmin(memberDb)}`;
    await postgresAdmin.end();
  }
});

async function serveStaticTestSite(getApp) {
  const http = require("node:http");
  const site = resolve("out");
  const types = {
    ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp",
    ".json": "application/json", ".txt": "text/plain", ".woff2": "font/woff2",
  };
  const web = http.createServer(async (request, response) => {
    try {
      const path = new URL(request.url, "http://localhost").pathname;
      if (path.startsWith("/api/v1/")) {
        const chunks = [];
        for await (const chunk of request) chunks.push(chunk);
        const api = await getApp().inject({
          url: request.url, method: request.method, headers: request.headers,
          ...(chunks.length ? { payload: Buffer.concat(chunks) } : {}),
        });
        response.writeHead(api.statusCode, api.headers).end(api.rawPayload);
        return;
      }
      const file = resolve(site, "." + path, ...(path.endsWith("/") ? ["index.html"] : []));
      if (!file.startsWith(site + sep)) return response.writeHead(404).end();
      const bytes = await readFile(file);
      response.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" }).end(bytes);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise(resolveListening => web.listen(0, "127.0.0.1", resolveListening));
  return web;
}

async function smokeBrowser({ origin, backend, connectionId, passId, phone, setOffline }) {
  const { default: puppeteer } = await import(require("node:url").pathToFileURL(require.resolve("puppeteer", { paths: [backend] })));
  let browser;
  try {
    browser = await puppeteer.launch({ executablePath: process.env.BEYOND_TEST_CHROME, headless: true });
    const page = await browser.newPage();
    await page.setViewport({ width: 320, height: 720 });
    async function fits(selector) {
      await page.waitForSelector(selector);
      assert.equal(await page.$eval("html", el => el.scrollWidth <= el.clientWidth), true, page.url());
    }
    await page.goto(origin + "/get-started/", { waitUntil: "networkidle0" });
    await fits(".start-actions");
    await page.goto(`${origin}/memberships/?connection=${connectionId}&id=${passId}`, { waitUntil: "networkidle0" });
    await fits("#login-phone");
    await page.type("#login-phone", phone.slice(3));
    const [sent] = await Promise.all([
      page.waitForResponse(response => response.url().endsWith("/auth/challenges")),
      page.click("form button[type=submit]"),
    ]);
    assert.equal(sent.status(), 202, await sent.text());
    await fits("#login-code");
    await page.type("#login-code", "421739");
    const [verified] = await Promise.all([
      page.waitForResponse(response => response.url().endsWith("/verify")),
      page.click("form button[type=submit]"),
    ]);
    assert.equal(verified.status(), 204);
    await fits(".membership-card");
    assert.match(await page.$eval(".membership-card", card => card.textContent), /Monthly/);
    assert.match(page.url(), new RegExp(passId));
    await page.reload({ waitUntil: "networkidle0" });
    await page.waitForSelector(".membership-card");
    await page.goto(origin + "/", { waitUntil: "networkidle0" });
    await page.waitForFunction(() => document.querySelectorAll(".wallet-track .membership-card").length === 3);
    assert.deepEqual(await page.$$eval(".membership-card h2", headings => headings.map(h => h.textContent)),
      ["Ravi Member", "Asha Member", "Dev Member"]);
    assert.deepEqual(await page.$$eval(".membership-card .pass-kind", items => items.map(item => item.textContent)),
      ["Primary", "Family", "Friend"]);
    assert.equal(await page.$(".live-selectors select"), null);
    const next = 'button[aria-label="Next pass"]';
    await page.click(next);
    await page.waitForFunction(() => document.querySelector(".wallet-controls span")?.textContent === "2 / 3");
    await page.focus(".wallet-track");
    await page.keyboard.press("End");
    await page.waitForFunction(() => document.querySelector('button[aria-label="Next pass"]')?.disabled);
    await page.keyboard.press("Home");
    await page.waitForFunction(() => document.querySelector('button[aria-label="Previous pass"]')?.disabled);
    assert.equal(await page.$eval("html", el => el.scrollWidth <= el.clientWidth), true);
    assert.match(await page.$eval(".home-shortcuts", el => el.textContent), /Gym visits.*Shop essentials/);
    await page.setViewport({ width: 1280, height: 860 });
    await page.click(next);
    await page.waitForFunction(() => document.querySelector(".wallet-controls span")?.textContent === "2 / 3");
    await page.setViewport({ width: 390, height: 844 });
    await page.goto(origin + "/memberships/?connection=" + connectionId, { waitUntil: "networkidle0" });
    await page.waitForFunction(() => document.querySelectorAll(".membership-card").length === 3);
    assert.deepEqual(await page.$$eval(".membership-card h2", items => items.map(item => item.textContent)),
      ["Ravi Member", "Asha Member", "Dev Member"]);
    await page.click('a[aria-label="View pass for Asha Member"]');
    await page.waitForFunction(() => document.querySelector(".live-connection select")?.selectedOptions[0]?.textContent === "Asha Member · Family");
    await page.waitForFunction(() => document.querySelector(".membership-card")?.textContent.includes("Family monthly"));
    await page.click("a.section-link");
    await page.waitForFunction(() => document.querySelector("h1")?.textContent.includes("Pass history"));
    await page.waitForFunction(() => document.querySelector(".membership-card h2")?.textContent === "Asha Member");
    assert.equal(await page.$$eval(".membership-card", items => items.length), 1);
    await page.setViewport({ width: 320, height: 720 });
    await page.goto(origin + "/activity/?connection=" + connectionId, { waitUntil: "networkidle0" });
    await fits(".member-visits li");
    await page.click(".member-profile-shortcut");
    await fits(".member-fields");
    assert.match(await page.$eval(".member-identity", el => el.textContent), /Ravi Member/);
    await page.goto(origin + "/workouts/?connection=" + connectionId, { waitUntil: "networkidle0" });
    const assignedWorkout = ".assigned-workouts details";
    await fits(assignedWorkout + " summary");
    await page.$eval(assignedWorkout + " summary", el => el.scrollIntoView({ block: "center" }));
    await page.locator(assignedWorkout + " summary").click();
    await page.waitForSelector(assignedWorkout + "[open]");
    await page.setViewport({ width: 768, height: 900 });
    await fits(".desktop-nav");
    await page.setViewport({ width: 320, height: 720 });
    setOffline(true);
    await page.goto(origin + "/", { waitUntil: "networkidle0" });
    await page.waitForFunction(() => document.body.textContent.includes("Gymatrix is offline") && document.querySelectorAll(".membership-card").length === 3);
    await page.goto(origin + "/shop/", { waitUntil: "networkidle0" });
    await fits(".member-products article");
    await page.click('button[aria-label="Request Mix Shaker"]');
    await page.waitForFunction(() => document.body.textContent.includes("Item request saved."));
    await page.goto(origin + "/workouts/", { waitUntil: "networkidle0" });
    await fits(".workout-entry");
    await page.type('input[name="name"]', "Browser session");
    await page.type('input[name="minutes"]', "20");
    await page.click('button[type="submit"]');
    await page.waitForFunction(() => document.body.textContent.includes("Workout logged."));
    setOffline(false);
    await new Promise(resolve => setTimeout(resolve,5100));
    await page.locator(".member-profile-shortcut").click();
    await page.locator(".profile-session button").click();
    await page.waitForSelector("#login-phone");
  } finally {
    await browser?.close();
  }
}
