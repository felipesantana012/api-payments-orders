const { ZodError } = require("zod");
const { AppError } = require("../errors/app-error");
const { logger } = require("../common/logger");

function errorHandler(error, req, res, _next) {
  if (error.type === "entity.too.large") {
    return res.status(413).json({
      error: "payload_too_large",
      message: "Corpo da requisição excede o limite permitido",
    });
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      error: "invalid_json",
      message: "O corpo da requisição contém JSON inválido",
    });
  }

  if (error instanceof ZodError) {
    return res.status(400).json({
      error: "validation_error",
      message: "Dados inválidos",
      details: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      error: error.code,
      message: error.message,
    });
  }

  logger.error("http.request.failed", {
    requestId: req.requestId,
    errorName: error.name,
  });
  return res.status(500).json({
    error: "internal_error",
    message: "Erro interno do servidor",
  });
}

module.exports = { errorHandler };
