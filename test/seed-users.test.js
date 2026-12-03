const { test } = require("node:test");
const assert = require("node:assert/strict");
const seedUsers = require("../src/database/seeders/20261203123000-seed-users");

const seedEnvKeys = [
  "SEED_CUSTOMER_EMAIL",
  "SEED_CUSTOMER_PASSWORD",
  "SEED_ADMIN_EMAIL",
  "SEED_ADMIN_PASSWORD",
];

test("user seed requires valid seed-specific environment variables", async () => {
  const previousValues = new Map(
    seedEnvKeys.map((key) => [key, process.env[key]]),
  );

  for (const key of seedEnvKeys) {
    delete process.env[key];
  }

  try {
    await assert.rejects(
      seedUsers.up({}),
      /Variáveis de seed ausentes ou inválidas:.*SEED_CUSTOMER_EMAIL/,
    );
  } finally {
    for (const [key, value] of previousValues) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
});
