const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");

process.env.DATABASE_URL = "mysql://test:test@localhost:3306/test";
process.env.JWT_SECRET = "test-secret-with-more-than-thirty-two-characters";
process.env.SEED_CUSTOMER_EMAIL = "";
process.env.SEED_CUSTOMER_PASSWORD = "";
process.env.SEED_ADMIN_EMAIL = "";
process.env.SEED_ADMIN_PASSWORD = "";

const { createApp } = require("../src/app");
const { signAccessToken } = require("../src/modules/auth/jwt");
const { authRepository } = require("../src/modules/auth/auth.repository");

let server;
let baseUrl;
const customer = {
  id: "customer-1",
  email: "customer@example.test",
  role: "customer",
  passwordHash: bcrypt.hashSync("correct-password", 4),
};

before(async () => {
  server = createApp().listen(0);
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

function login(body) {
  return fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("root endpoint is public", async () => {
  const response = await fetch(`${baseUrl}/`);

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("login succeeds without valid seed credentials configured", async (t) => {
  t.mock.method(authRepository, "findUserByEmail", async (email) => {
    assert.equal(email, customer.email);
    return customer;
  });

  const response = await login({
    email: "CUSTOMER@example.test",
    password: "correct-password",
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(body).sort(), ["accessToken", "expiresIn", "tokenType"]);
  assert.equal(typeof body.accessToken, "string");
  assert.ok(body.accessToken.length > 0);
  assert.equal(body.tokenType, "Bearer");
  assert.equal(typeof body.expiresIn, "number");

  const authenticatedResponse = await fetch(`${baseUrl}/auth/me`, {
    headers: { authorization: `Bearer ${body.accessToken}` },
  });
  assert.equal(authenticatedResponse.status, 200);
});

test("login rejects an incorrect password", async (t) => {
  t.mock.method(authRepository, "findUserByEmail", async () => customer);

  const response = await login({
    email: customer.email,
    password: "incorrect-password",
  });
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.error, "unauthorized");
});

test("login rejects unknown users", async (t) => {
  t.mock.method(authRepository, "findUserByEmail", async () => null);

  const response = await login({
    email: "unknown@example.test",
    password: "correct-password",
  });
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.error, "unauthorized");
});

test("login validates the request body", async () => {
  const response = await login({ email: "invalid-email", password: "" });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error, "validation_error");
});

test("protected routes reject requests without a token", async () => {
  const response = await fetch(`${baseUrl}/auth/me`);

  assert.equal(response.status, 401);
});

test("admin route enforces the admin role", async () => {
  const customerToken = signAccessToken({
    id: "customer-1",
    email: "customer@example.test",
    role: "customer",
  });
  const adminToken = signAccessToken({
    id: "admin-1",
    email: "admin@example.test",
    role: "admin",
  });

  const customerResponse = await fetch(`${baseUrl}/auth/admin`, {
    headers: { authorization: `Bearer ${customerToken}` },
  });
  const adminResponse = await fetch(`${baseUrl}/auth/admin`, {
    headers: { authorization: `Bearer ${adminToken}` },
  });

  assert.equal(customerResponse.status, 403);
  assert.equal(adminResponse.status, 200);
});
