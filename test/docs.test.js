const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");

process.env.DATABASE_URL = "mysql://test:test@localhost:3306/test";
process.env.JWT_SECRET = "test-secret-with-more-than-thirty-two-characters";

const { createApp } = require("../src/app");

let server;
let baseUrl;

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

test("Swagger UI is publicly accessible", async () => {
  const response = await fetch(`${baseUrl}/docs/`);
  const body = await response.text();

  assert.equal(response.status, 200);
  assert.match(body, /swagger-ui/);
});

test("OpenAPI document is public and describes protected routes", async () => {
  const response = await fetch(`${baseUrl}/docs/openapi.json`);
  const openApi = await response.json();

  assert.equal(response.status, 200);
  assert.equal(openApi.openapi, "3.0.3");
  assert.ok(openApi.paths["/payments/{paymentId}/approve"]);
  assert.equal(
    openApi.components.securitySchemes.bearerAuth.scheme,
    "bearer",
  );
});
