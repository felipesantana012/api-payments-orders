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
  const withSlash = await fetch(`${baseUrl}/docs/`);
  const withoutSlash = await fetch(`${baseUrl}/docs`);
  const body = await withSlash.text();

  assert.equal(withSlash.status, 200);
  assert.equal(withoutSlash.status, 200);
  assert.equal(withSlash.headers.get("content-security-policy"), null);
  assert.match(body, /cdn\.jsdelivr\.net\/npm\/swagger-ui-dist@5\.36\.0\/swagger-ui-bundle\.js/);
  assert.match(body, /url: "\/docs\/openapi\.json"/);
  assert.doesNotMatch(body, /swagger-ui-init\.js/);
});

test("OpenAPI document is public and describes protected routes", async () => {
  const response = await fetch(`${baseUrl}/docs/openapi.json`);
  const openApi = await response.json();

  assert.equal(response.status, 200);
  assert.equal(openApi.openapi, "3.0.3");
  assert.ok(openApi.paths["/payments/{paymentId}/approve"]);
  assert.ok(openApi.paths["/orders"].get.parameters.some(
    (parameter) => parameter.name === "paymentStatus",
  ));
  assert.ok(openApi.paths["/orders"].get.responses["400"]);
  assert.ok(openApi.paths["/payments"].get.parameters.some(
    (parameter) => parameter.name === "status",
  ));
  assert.ok(openApi.paths["/payments"].get.responses["400"]);
  assert.equal(
    openApi.components.securitySchemes.bearerAuth.scheme,
    "bearer",
  );
});
