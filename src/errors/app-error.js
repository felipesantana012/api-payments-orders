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

class ConflictError extends AppError {
  constructor(message = "A operação conflita com o estado atual do recurso") {
    super(409, message, "conflict");
  }
}

class ServiceUnavailableError extends AppError {
  constructor(message = "Serviço temporariamente indisponível") {
    super(503, message, "service_unavailable");
  }
}

class BadGatewayError extends AppError {
  constructor(
    message = "Falha na comunicação com o gateway de pagamento",
    { outcomeUnknown = false } = {},
  ) {
    super(502, message, "payment_gateway_error");
    this.outcomeUnknown = outcomeUnknown;
  }
}

module.exports = {
  AppError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  ServiceUnavailableError,
  BadGatewayError,
};
