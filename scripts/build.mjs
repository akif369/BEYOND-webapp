import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const release = Date.now();
const required = process.env.APP_UPDATE_REQUIRED ?? "false";
const configuredMinimum = process.env.APP_MIN_SUPPORTED_RELEASE ?? "0";
const minimum = Number(configuredMinimum);

if (required !== "true" && required !== "false") {
  throw new Error("APP_UPDATE_REQUIRED must be true or false.");
}
if (!/^\d+$/.test(configuredMinimum) || !Number.isSafeInteger(minimum) || minimum > release) {
  throw new Error("APP_MIN_SUPPORTED_RELEASE must be 0 or a release number from an earlier build.");
}

const result = spawnSync(process.execPath, [require.resolve("next/dist/bin/next"), "build", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_APP_RELEASE: String(release) },
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

writeFileSync("out/app-version.json", JSON.stringify({
  release,
  minimumSupportedRelease: required === "true" ? release : minimum,
}) + "\n");
console.log(`Published update manifest for release ${release} in out/app-version.json`);
