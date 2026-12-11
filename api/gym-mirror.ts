import postgres from "postgres";
import { createHmac, randomUUID } from "node:crypto";
import {
  gymConnections,
  connection,
  memberData,
  pass,
  workout,
  visit,
  type Connection,
} from "../lib/member-api-contract";

export class GymUnavailable extends Error {}
type Upstream = (
  path: string,
  payload: unknown,
  requestId: string,
) => Promise<unknown>;
type Snapshot = { profiles: Connection[]; synced_at: Date | null };
type Filters = {
  before?: { time: string; id: string };
  passId?: string;
  after?: string;
};
const day = 86400000;
function allowedOffline(profile: Connection, at: Date | null) {
  return (
    at &&
    Date.now() - at.getTime() <
      (profile.relationship === "PRIMARY" ? day : 900000)
  );
}

export function gymMirror(
  databaseUrl: string,
  upstream: Upstream,
  gymKey: string,
) {
  // A slow upstream must leave database connections available for sign-in, shopping and training.
  const sql = postgres(databaseUrl, {
    max: 4,
    connect_timeout: 4,
    idle_timeout: 20,
    prepare: false,
    connection: {
      statement_timeout: 8000,
      idle_in_transaction_session_timeout: 8000,
    },
  });
  async function lock(tx: postgres.TransactionSql, phone: string) {
    await tx`INSERT INTO gym_snapshots(phone) VALUES(${phone}) ON CONFLICT DO NOTHING`;
    const [row] = await tx<
      Snapshot[]
    >`SELECT profiles,synced_at FROM gym_snapshots WHERE phone=${phone} FOR UPDATE`;
    return row;
  }
  async function overview(
    phone: string,
    requestId: string,
    background = false,
  ) {
    return sql.begin(async (tx) => {
      const snapshot = await lock(tx, phone);
      const [attempt] = background
        ? await tx`SELECT attempted_at FROM gym_snapshots WHERE phone=${phone} AND synced_at IS NOT NULL`
        : [];
      if (attempt && Date.now() - attempt.attempted_at.getTime() < 280000)
        return;
      await tx`UPDATE gym_snapshots SET attempted_at=clock_timestamp() WHERE phone=${phone}`;
      let matches;
      try {
        matches = gymConnections.parse(
          await upstream(
            "connections",
            { phone, includePasses: true },
            requestId,
          ),
        );
      } catch (error) {
        if (!(error instanceof GymUnavailable)) throw error;
        return {
          connections: snapshot.profiles.filter((p) =>
            allowedOffline(p, snapshot.synced_at),
          ),
          offline: true,
          syncedAt: snapshot.synced_at?.toISOString() ?? null,
        };
      }
      const profiles: Connection[] = [];
      if (matches.length) {
        const values = matches.map((m) => ({
          organization_id: m.organizationId,
          member_id: m.memberId,
        }));
        await tx`INSERT INTO connection_references ${tx(values, "organization_id", "member_id")} ON CONFLICT DO NOTHING`;
        const refs =
          await tx`SELECT id,organization_id,member_id FROM connection_references
          JOIN unnest(${tx.array(matches.map((m) => m.organizationId))}::uuid[],${tx.array(matches.map((m) => m.memberId))}::uuid[])
          AS matched(organization_id,member_id) USING(organization_id,member_id)`;
        const ids = new Map(
          refs.map((r) => [r.organization_id + "/" + r.member_id, r.id]),
        );
        for (const { organizationId, memberId, ...display } of matches) {
          profiles.push(
            connection.parse({
              ...display,
              id: ids.get(organizationId + "/" + memberId),
              gymId: createHmac("sha256", gymKey)
                .update("gym:" + organizationId)
                .digest("base64url"),
            }),
          );
        }
      }
      const retained = profiles
        .filter((p) =>
          snapshot.profiles.some(
            (old) =>
              old.id === p.id &&
              old.passOnly === p.passOnly &&
              old.relationship === p.relationship,
          ),
        )
        .map((p) => p.id);
      await tx`DELETE FROM gym_resource_pages WHERE phone=${phone} AND NOT (connection_id=ANY(${tx.array(retained)}::uuid[]))`;
      const [updated] =
        await tx`UPDATE gym_snapshots SET profiles=${tx.json(JSON.parse(JSON.stringify(profiles)))},
        synced_at=clock_timestamp() WHERE phone=${phone} RETURNING synced_at`;
      return {
        connections: profiles,
        offline: false,
        syncedAt: updated.synced_at.toISOString() as string,
      };
    });
  }

  async function resource(
    phone: string,
    id: string,
    name: string,
    filters: Filters,
    requestId: string,
    background = false,
  ) {
    const key = JSON.stringify(filters);
    return sql.begin(async (tx) => {
      const snapshot = await lock(tx, phone);
      const profile = snapshot.profiles.find((p) => p.id === id);
      if (
        background &&
        (!profile ||
          (profile.passOnly && (name === "attendance" || name === "workouts")))
      )
        return null;
      const [ref] =
        await tx`SELECT member_id, organization_id FROM connection_references WHERE id=${id}`;
      if (!ref) return null;
      let raw;
      try {
        raw = await upstream(
          "member-data/" + name,
          {
            phone,
            memberId: ref.member_id,
            organizationId: ref.organization_id,
            ...filters,
          },
          requestId,
        );
      } catch (error) {
        if (!(error instanceof GymUnavailable)) throw error;
        if (!profile || !allowedOffline(profile, snapshot.synced_at))
          return null;
        if (profile.passOnly && (name === "attendance" || name === "workouts"))
          return null;
        if (name === "passes" && filters.passId) {
          const [saved] =
            await tx`SELECT page.payload->>'asOf' AS "asOf", item FROM gym_resource_pages page
            CROSS JOIN LATERAL jsonb_array_elements(page.payload->'items') item
            WHERE phone=${phone} AND connection_id=${id} AND resource IN ('passes','pass-history')
              AND synced_at > now()-interval '24 hours' AND item->>'id'=${filters.passId}
            ORDER BY synced_at DESC LIMIT 1`;
          if (
            profile.effectivePass?.id === filters.passId &&
            profile.asOf &&
            (!saved || Date.parse(profile.asOf) >= Date.parse(saved.asOf))
          ) {
            return {
              asOf: profile.asOf,
              items: [profile.effectivePass],
              offline: true,
            };
          }
          if (saved)
            return { asOf: saved.asOf, items: [saved.item], offline: true };
        }
        const [page] =
          await tx`SELECT payload FROM gym_resource_pages WHERE phone=${phone} AND connection_id=${id}
          AND resource=${name} AND page_key=${key} AND synced_at > now() - interval '24 hours'`;
        if (!page) throw error;
        return { ...page.payload, offline: true };
      }
      if (raw === null) {
        await tx`DELETE FROM gym_resource_pages WHERE phone=${phone} AND connection_id=${id}`;
        await tx`UPDATE gym_snapshots SET profiles=${tx.json(JSON.parse(JSON.stringify(snapshot.profiles.filter((p) => p.id !== id))))}
          WHERE phone=${phone}`;
        return null;
      }
      const data =
        name === "workouts"
          ? memberData(workout).parse(raw)
          : name === "attendance"
            ? memberData(visit).parse(raw)
            : memberData(pass).parse(raw);
      if (
        profile &&
        (data.items.length || !Object.values(filters).some(Boolean))
      ) {
        await tx`INSERT INTO gym_resource_pages(phone,connection_id,resource,page_key,payload)
          VALUES(${phone},${id},${name},${key},${tx.json(JSON.parse(JSON.stringify(data)))})
          ON CONFLICT(phone,connection_id,resource,page_key) DO UPDATE SET payload=excluded.payload,synced_at=clock_timestamp()`;
      } else if (profile) {
        await tx`DELETE FROM gym_resource_pages WHERE phone=${phone} AND connection_id=${id} AND resource=${name} AND page_key=${key}`;
      }
      return data;
    });
  }
  let busy = false;
  async function tick() {
    if (busy) return;
    busy = true;
    try {
      const phones =
        await sql`SELECT DISTINCT s.phone,c.attempted_at FROM member_sessions s LEFT JOIN gym_snapshots c ON c.phone=s.phone
        WHERE s.expires_at>now() AND (c.attempted_at IS NULL OR c.attempted_at < now()-interval '5 minutes')
        ORDER BY c.attempted_at NULLS FIRST,s.phone LIMIT 24`;
      for (const row of phones) await overview(row.phone, randomUUID(), true);
      const pages =
        await sql`SELECT s.phone, profile->>'id' AS id, r.name FROM gym_snapshots s
        CROSS JOIN LATERAL jsonb_array_elements(s.profiles) profile
        CROSS JOIN (VALUES ('pass-history'), ('attendance'), ('workouts')) AS r(name)
        LEFT JOIN gym_resource_pages page ON page.phone=s.phone AND page.connection_id=(profile->>'id')::uuid
          AND page.resource=r.name AND page.page_key='{}'
        WHERE s.synced_at > now()-interval '6 minutes' AND EXISTS
          (SELECT 1 FROM member_sessions ms WHERE ms.phone=s.phone AND ms.expires_at>now())
          AND (r.name='pass-history' OR NOT coalesce((profile->>'passOnly')::boolean,false))
          AND (page.synced_at IS NULL OR page.synced_at < now()-interval '15 minutes')
        ORDER BY page.synced_at NULLS FIRST,s.phone,id,r.name LIMIT 32`;
      for (const page of pages) {
        try {
          await resource(
            page.phone,
            page.id,
            page.name,
            {},
            randomUUID(),
            true,
          );
        } catch (error) {
          if (error instanceof GymUnavailable) break;
          throw error;
        }
      }
      await sql`DELETE FROM gym_resource_pages WHERE synced_at < now()-interval '24 hours'`;
      await sql`DELETE FROM gym_snapshots WHERE attempted_at < now()-interval '2 days'`;
    } finally {
      busy = false;
    }
  }
  return { overview, resource, tick, close: () => sql.end({ timeout: 5 }) };
}
