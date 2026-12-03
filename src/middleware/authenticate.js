const { verifyAccessToken } = require("../modules/auth/jwt");
const { UnauthorizedError } = require("../errors/app-error");

function authenticate(req, _res, next) {
  const authorization = req.get("authorization");
  const match = authorization && authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return next(new UnauthorizedError("Token ausente"));
  }

  try {
    req.user = verifyAccessToken(match[1]);
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { authenticate };
