import { buildApp } from "./app";
import { readConfig } from "./config";
import { consoleVerify, twilioVerify } from "./sms";

async function start() {
  const config = readConfig();
  const sms = config.OTP_DELIVERY === "console" ? consoleVerify(config) : twilioVerify(config);
  const app = await buildApp(config, sms);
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
