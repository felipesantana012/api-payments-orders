const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");

process.env.DATABASE_URL = "mysql://test:test@localhost:3306/test";
process.env.JWT_SECRET = "test-secret-with-more-than-thirty-two-characters";

const { createApp } = require("../src/app");
const { orderRepository } = require("../src/modules/orders/order.repository");
const { signAccessToken } = require("../src/modules/auth/jwt");
const { productRepository } = require("../src/modules/products/product.repository");

const customerId = "9f5e8864-b978-4c96-bb95-60b0c1a8b7fd";
const productId = "8f18e019-dd9b-4619-b4ca-7621c32630aa";
const orderId = "570ad10a-6a1e-4e4c-9908-5b2982da8a30";
const customerToken = signAccessToken({
  id: customerId,
  email: "customer@example.test",
  role: "customer",
});
const product = {
  id: productId,
  sku: "TSHIRT-001",
  name: "Camiseta básica",
  description: "Produto de teste",
  priceCents: 7990,
  isActive: true,
};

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

function createOrder(body, token = customerToken) {
  const headers = { "content-type": "application/json" };

  if (token) {
    headers.authorization = `Bearer ${token}`;
  }

  return fetch(`${baseUrl}/orders`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

test("product catalog returns products from the repository", async (t) => {
  t.mock.method(productRepository, "listActive", async () => [product]);

  const response = await fetch(`${baseUrl}/products`, {
    headers: { authorization: `Bearer ${customerToken}` },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.products.length, 1);
  assert.equal(body.products[0].priceCents, product.priceCents);
});

test("product catalog requires authentication", async () => {
  const response = await fetch(`${baseUrl}/products`);

  assert.equal(response.status, 401);
});

test("creating an order calculates its total from catalog prices", async (t) => {
  t.mock.method(productRepository, "findActiveByIds", async (ids) => {
    assert.deepEqual(ids, [productId]);
    return [product];
  });
  t.mock.method(orderRepository, "createWithItems", async (data) => ({
    id: orderId,
    status: "pending_payment",
    ...data,
    items: data.items,
  }));

  const response = await createOrder({
    items: [{ productId, quantity: 2 }],
  });
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.order.totalAmountCents, 15980);
  assert.equal(body.order.items[0].unitPriceCents, 7990);
  assert.equal(body.order.items[0].lineTotalCents, 15980);
  assert.equal(body.order.userId, customerId);
});

test("creating an order rejects client-supplied prices", async () => {
  const response = await createOrder({
    items: [{ productId, quantity: 1, unitPriceCents: 1 }],
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error, "validation_error");
});

test("creating an order rejects unavailable products", async (t) => {
  t.mock.method(productRepository, "findActiveByIds", async () => []);

  const response = await createOrder({
    items: [{ productId, quantity: 1 }],
  });
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.error, "not_found");
});

test("orders require authentication", async () => {
  const response = await createOrder(
    { items: [{ productId, quantity: 1 }] },
    null,
  );

  assert.equal(response.status, 401);
});

test("customers cannot retrieve orders that do not belong to them", async (t) => {
  t.mock.method(orderRepository, "findByIdForUser", async (id, userId) => {
    assert.equal(id, orderId);
    assert.equal(userId, customerId);
    return null;
  });

  const response = await fetch(`${baseUrl}/orders/${orderId}`, {
    headers: { authorization: `Bearer ${customerToken}` },
  });
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.error, "not_found");
});
