import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const envFile = ".env.development";
const secrets = [
  "BEYOND_DB_PASSWORD",
  "THROTTLE_HMAC_KEY",
  "EDGE_PROXY_TOKEN",
  "GYMATRIX_SERVICE_TOKEN",
  "GYMATRIX_DEV_DB_PASSWORD",
  "GYMATRIX_DEV_JWT_ACCESS_SECRET",
  "GYMATRIX_DEV_JWT_REFRESH_SECRET",
];
try {
  const entries = [
    "WEB_PORT=3001",
    "GYMATRIX_API_ORIGIN=http://gymatrix:5000",
    ...secrets.map(name => `${name}=${randomBytes(32).toString("hex")}`),
  ];
  writeFileSync(new URL(envFile, root), entries.join("\n") + "\n", { flag: "wx", mode: 0o600 });
} catch (error) {
  if (error.code !== "EEXIST") throw error;
}

const command = process.argv.slice(2);
const localConfig = parseEnv(readFileSync(new URL(envFile, root), "utf8"));
const gymatrixOrigin = process.env.GYMATRIX_API_ORIGIN ?? localConfig.GYMATRIX_API_ORIGIN;
const gymatrixOptions = gymatrixOrigin === "http://host.docker.internal:5000"
  ? ["--project-name", "beyond-member-dev-host"]
  : ["--profile", "seeded-gymatrix"];
const result = spawnSync("docker", [
  "compose", "--env-file", envFile, "-f", "compose.yaml", "-f", "compose.dev.yaml", ...gymatrixOptions,
  ...(command.length ? command : ["up", "--build", "-d", "--wait"]),
], { cwd: fileURLToPath(root), stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
