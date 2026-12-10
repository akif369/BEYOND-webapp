import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import postgres from "postgres";

export async function migrate(databaseUrl: string) {
  const sql = postgres(databaseUrl, { max: 1, connect_timeout: 5, onnotice: () => {} });
  const folder = join(process.cwd(), "api", "migrations");
  try {
    await sql.begin(async tx => {
      await tx`SELECT pg_advisory_xact_lock(721602195)`;
      await tx`CREATE TABLE IF NOT EXISTS beyond_migrations
        (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`;
      for (const name of (await readdir(folder)).filter(file => file.endsWith(".sql")).sort()) {
        const contents = await readFile(join(folder, name), "utf8");
        const checksum = createHash("sha256").update(contents.replace(/\r\n/g, "\n")).digest("hex");
        const [previous] = await tx`SELECT checksum FROM beyond_migrations WHERE name = ${name}`;
        if (previous) {
          if (previous.checksum !== checksum) throw new Error(`Migration changed after application: ${name}`);
          continue;
        }
        await tx.unsafe(contents).simple();
        await tx`INSERT INTO beyond_migrations (name, checksum) VALUES (${name}, ${checksum})`;
      }
    });
  } finally {
    await sql.end({ timeout: 5 });
  }
}

if (process.argv.includes("--apply")) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  migrate(url).catch(error => {
    console.error("Beyond Matrix database migration failed", error instanceof Error ? error.name : "Error");
    process.exitCode = 1;
  });
}
