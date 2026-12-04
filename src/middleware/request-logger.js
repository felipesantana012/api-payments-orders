const { randomUUID } = require("node:crypto");
const { logger } = require("../common/logger");

function requestLogger(req, res, next) {
  const requestId = randomUUID();
  const startedAt = process.hrtime.bigint();
  const path = req.path;

  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  res.on("finish", () => {
    logger.info("http.request.completed", {
      requestId,
      method: req.method,
      path,
      statusCode: res.statusCode,
      durationMs: Number(process.hrtime.bigint() - startedAt) / 1e6,
    });
  });

  next();
}

module.exports = { requestLogger };
