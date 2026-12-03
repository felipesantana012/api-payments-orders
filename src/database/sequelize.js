const { Sequelize } = require("sequelize");
const { env } = require("../config/env");

const sequelize = new Sequelize(env.DATABASE_URL, {
  dialect: "mysql",
  logging: false,
  dialectOptions:
    env.NODE_ENV === "production"
      ? { ssl: { rejectUnauthorized: true } }
      : { allowPublicKeyRetrieval: true },
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
});

module.exports = { sequelize };
