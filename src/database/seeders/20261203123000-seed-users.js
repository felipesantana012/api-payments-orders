"use strict";

const { randomUUID } = require("node:crypto");
const bcrypt = require("bcryptjs");
const { QueryTypes } = require("sequelize");
const { z } = require("zod");

const seedUsersEnvSchema = z.object({
  SEED_CUSTOMER_EMAIL: z.string().email(),
  SEED_CUSTOMER_PASSWORD: z.string().min(8),
  SEED_ADMIN_EMAIL: z.string().email(),
  SEED_ADMIN_PASSWORD: z.string().min(8),
});

module.exports = {
  async up(queryInterface) {
    const parsedEnv = seedUsersEnvSchema.safeParse(process.env);

    if (!parsedEnv.success) {
      const invalidVariables = Object.keys(parsedEnv.error.flatten().fieldErrors);
      throw new Error(
        `Variáveis de seed ausentes ou inválidas: ${invalidVariables.join(", ")}`,
      );
    }

    const seedEnv = parsedEnv.data;
    const users = [
      {
        email: seedEnv.SEED_CUSTOMER_EMAIL.toLowerCase(),
        password: seedEnv.SEED_CUSTOMER_PASSWORD,
        role: "customer",
      },
      {
        email: seedEnv.SEED_ADMIN_EMAIL.toLowerCase(),
        password: seedEnv.SEED_ADMIN_PASSWORD,
        role: "admin",
      },
    ];
    const existingUsers = await queryInterface.sequelize.query(
      "SELECT email FROM users WHERE email IN (:emails)",
      {
        replacements: { emails: users.map((user) => user.email) },
        type: QueryTypes.SELECT,
      },
    );
    const existingEmails = new Set(existingUsers.map((user) => user.email));
    const now = new Date();
    const newUsers = [];

    for (const user of users) {
      if (existingEmails.has(user.email)) {
        continue;
      }

      newUsers.push({
        id: randomUUID(),
        email: user.email,
        password_hash: await bcrypt.hash(user.password, 10),
        role: user.role,
        created_at: now,
        updated_at: now,
      });
    }

    if (newUsers.length > 0) {
      await queryInterface.bulkInsert("users", newUsers);
    }
  },

  async down() {},
};
