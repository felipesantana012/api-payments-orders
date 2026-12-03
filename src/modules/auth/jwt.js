const jwt = require("jsonwebtoken");
const { env } = require("../../config/env");
const { UnauthorizedError } = require("../../errors/app-error");

function signAccessToken(user) {
  return jwt.sign(
    { email: user.email, role: user.role },
    env.JWT_SECRET,
    {
      algorithm: "HS256",
      subject: user.id,
      expiresIn: env.JWT_EXPIRES_IN_SECONDS,
    },
  );
}

function verifyAccessToken(token) {
  let decoded;

  try {
    decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    throw new UnauthorizedError("Token inválido ou expirado");
  }

  if (
    typeof decoded !== "object" ||
    decoded === null ||
    typeof decoded.sub !== "string" ||
    typeof decoded.email !== "string" ||
    (decoded.role !== "customer" && decoded.role !== "admin")
  ) {
    throw new UnauthorizedError("Token inválido");
  }

  return {
    id: decoded.sub,
    email: decoded.email,
    role: decoded.role,
  };
}

module.exports = { signAccessToken, verifyAccessToken };
