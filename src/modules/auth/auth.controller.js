const { loginBodySchema } = require("./auth.schema");
const { authService } = require("./auth.service");

class AuthController {
  async login(req, res) {
    const input = loginBodySchema.parse(req.body);
    const result = await authService.login(input);
    return res.status(200).json(result);
  }

  me(req, res) {
    return res.status(200).json({ user: req.user });
  }

  adminAccess(req, res) {
    return res.status(200).json({
      message: "Acesso administrativo autorizado",
      user: req.user,
    });
  }
}

const authController = new AuthController();

module.exports = { authController };
