import { buildApp } from "./app";
import { readConfig } from "./config";
import { twilioVerify } from "./sms";

async function start() {
  const config = readConfig();
  const app = await buildApp(config, twilioVerify(config));
  function shutdown() {
    void app.close().catch(() => { process.exitCode = 1; });
  }
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
  await app.listen({ host: config.HOST, port: config.PORT });
}

start().catch(() => {
  console.error("Beyond Matrix API startup failed. Check its environment and port.");
  process.exitCode = 1;
});
