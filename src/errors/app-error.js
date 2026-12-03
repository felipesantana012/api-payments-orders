class AppError extends Error {
  constructor(statusCode, message, code) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

class UnauthorizedError extends AppError {
  constructor(message = "Não autenticado") {
    super(401, message, "unauthorized");
  }
}

class ForbiddenError extends AppError {
  constructor(message = "Acesso não autorizado") {
    super(403, message, "forbidden");
  }
}

class NotFoundError extends AppError {
  constructor(message = "Recurso não encontrado") {
    super(404, message, "not_found");
  }
}

module.exports = {
  AppError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
};
