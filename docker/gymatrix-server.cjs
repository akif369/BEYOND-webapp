const { buildApp } = require("./dist/app");
const { closeDatabaseConnection } = require("./dist/db");

async function start() {
  // Use Gymatrix's actual HTTP routes. The development fixture has no devices,
  // object storage, or background workers.
  const app = await buildApp();
  async function shutdown() {
    try {
      await app.close();
    } finally {
      await closeDatabaseConnection();
    }
  }
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => void shutdown().catch(() => { process.exitCode = 1; }));
  }
  await app.listen({ host: "0.0.0.0", port: 5000 });
}

start().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
