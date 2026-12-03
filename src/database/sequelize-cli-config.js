require("dotenv").config();

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL deve estar configurada para executar o Sequelize CLI");
}

const connection = {
  url: process.env.DATABASE_URL,
  dialect: "mysql",
  logging: false,
};

module.exports = {
  development: {
    ...connection,
    dialectOptions: { allowPublicKeyRetrieval: true },
  },
  test: {
    ...connection,
    dialectOptions: { allowPublicKeyRetrieval: true },
  },
  production: {
    ...connection,
    dialectOptions: { ssl: { rejectUnauthorized: true } },
  },
};
