const bcrypt = require("bcryptjs");
const { env } = require("../../config/env");
const { UnauthorizedError } = require("../../errors/app-error");
const { authRepository } = require("./auth.repository");
const { signAccessToken } = require("./jwt");

class AuthService {
  async login(input) {
    const user = await authRepository.findUserByEmail(input.email.toLowerCase());

    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new UnauthorizedError("E-mail ou senha inválidos");
    }

    const accessToken = signAccessToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      accessToken,
      tokenType: "Bearer",
      expiresIn: env.JWT_EXPIRES_IN_SECONDS,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    };
  }
}

const authService = new AuthService();

module.exports = { authService };
