const { User } = require("../users/user.model");

class AuthRepository {
  findUserByEmail(email) {
    return User.findOne({ where: { email } });
  }
}

const authRepository = new AuthRepository();

module.exports = { authRepository };
