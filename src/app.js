const express = require("express");
const { authRoutes } = require("./modules/auth/auth.routes");
const { errorHandler } = require("./middleware/error-handler");

function createApp() {
  const app = express();

  app.use(express.json());

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.use("/auth", authRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: "not_found", message: "Rota não encontrada" });
  });

  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
