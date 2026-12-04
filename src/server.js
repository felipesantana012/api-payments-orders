const { env } = require("./config/env");
const { createApp } = require("./app");
const { sequelize } = require("./database/sequelize");
const { logger } = require("./common/logger");

async function start() {
  await sequelize.authenticate();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info("server.started", { port: env.PORT });
  });

  async function shutdown(signal) {
    logger.info("server.shutdown.started", { signal });
    server.close(async (error) => {
      await sequelize.close();

      if (error) {
        logger.error("server.shutdown.failed", {
          signal,
          errorName: error.name,
        });
        process.exitCode = 1;
      }
    });
  }

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

start().catch(async (error) => {
  logger.error("server.start.failed", {
    errorName: error.name,
    errorCode: error.code,
  });
  await sequelize.close();
  process.exitCode = 1;
});
