const { env } = require("./config/env");
const { createApp } = require("./app");
const { sequelize } = require("./database/sequelize");

async function start() {
  await sequelize.authenticate();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`API ouvindo na porta ${env.PORT}`);
  });

  async function shutdown(signal) {
    console.log(`${signal} recebido; encerrando a API`);
    server.close(async (error) => {
      await sequelize.close();

      if (error) {
        console.error("Falha ao encerrar o servidor", error);
        process.exitCode = 1;
      }
    });
  }

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

start().catch(async (error) => {
  console.error("Falha ao iniciar a API", error);
  await sequelize.close();
  process.exitCode = 1;
});
