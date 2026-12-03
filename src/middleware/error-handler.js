const { ZodError } = require("zod");
const { AppError } = require("../errors/app-error");

function errorHandler(error, _req, res, _next) {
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

  console.error(error);
  return res.status(500).json({
    error: "internal_error",
    message: "Erro interno do servidor",
  });
}

module.exports = { errorHandler };
