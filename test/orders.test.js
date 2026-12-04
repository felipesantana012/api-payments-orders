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
const adminToken = signAccessToken({
  id: "4a82dc82-dcb4-4a2d-b932-6e0211745439",
  email: "admin@example.test",
  role: "admin",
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

test("customers see only active products", async (t) => {
  const inactiveProduct = { ...product, id: "inactive-product", isActive: false };
  t.mock.method(productRepository, "listActive", async () => [product]);

  const response = await fetch(`${baseUrl}/products`, {
    headers: { authorization: `Bearer ${customerToken}` },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.products.length, 1);
  assert.equal(body.products[0].priceCents, product.priceCents);
  assert.equal(body.products.some((item) => item.id === inactiveProduct.id), false);
});

test("admins see active and inactive products", async (t) => {
  const inactiveProduct = { ...product, id: "inactive-product", isActive: false };
  t.mock.method(productRepository, "listAll", async () => [
    product,
    inactiveProduct,
  ]);

  const response = await fetch(`${baseUrl}/products`, {
    headers: { authorization: `Bearer ${adminToken}` },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.products.length, 2);
  assert.deepEqual(
    body.products.map((item) => item.isActive),
    [true, false],
  );
});

test("product catalog requires authentication", async () => {
  const response = await fetch(`${baseUrl}/products`);

  assert.equal(response.status, 401);
});

test("customers list only their own orders", async (t) => {
  t.mock.method(
    orderRepository,
    "findAllForUser",
    async (userId, filters, pagination) => {
      assert.equal(userId, customerId);
      assert.deepEqual(filters, {});
      assert.deepEqual(pagination, { page: 1, limit: 20 });
      return {
        orders: [{ id: orderId, userId: customerId, items: [] }],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      };
    },
  );

  const response = await fetch(`${baseUrl}/orders`, {
    headers: { authorization: `Bearer ${customerToken}` },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body.orders.map((order) => order.userId), [customerId]);
  assert.deepEqual(body.pagination, {
    page: 1,
    limit: 20,
    total: 1,
    totalPages: 1,
  });
});

test("admins can list orders from all users", async (t) => {
  t.mock.method(orderRepository, "findAll", async () => ({
    orders: [
      { id: orderId, userId: customerId, items: [] },
      {
        id: "a93c4afe-39df-448a-8caf-1067bd49752a",
        userId: "another-user",
        items: [],
      },
    ],
    pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
  }));

  const response = await fetch(`${baseUrl}/orders`, {
    headers: { authorization: `Bearer ${adminToken}` },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.orders.length, 2);
  assert.notEqual(body.orders[0].userId, body.orders[1].userId);
});

test("order listing accepts status filters and bounded pagination", async (t) => {
  t.mock.method(
    orderRepository,
    "findAllForUser",
    async (userId, filters, pagination) => {
      assert.equal(userId, customerId);
      assert.deepEqual(filters, {
        status: "paid",
        paymentStatus: "approved",
      });
      assert.deepEqual(pagination, { page: 2, limit: 5 });
      return {
        orders: [{ id: orderId, userId, status: "paid", items: [] }],
        pagination: { page: 2, limit: 5, total: 6, totalPages: 2 },
      };
    },
  );

  const response = await fetch(
    `${baseUrl}/orders?status=paid&paymentStatus=approved&page=2&limit=5`,
    { headers: { authorization: `Bearer ${customerToken}` } },
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.orders[0].status, "paid");
  assert.deepEqual(body.pagination, {
    page: 2,
    limit: 5,
    total: 6,
    totalPages: 2,
  });
});

test("order listing rejects invalid filters and excessive page sizes", async () => {
  const invalidStatusResponse = await fetch(
    `${baseUrl}/orders?status=unknown`,
    { headers: { authorization: `Bearer ${customerToken}` } },
  );
  const invalidLimitResponse = await fetch(`${baseUrl}/orders?limit=101`, {
    headers: { authorization: `Bearer ${customerToken}` },
  });

  assert.equal(invalidStatusResponse.status, 400);
  assert.equal(invalidLimitResponse.status, 400);
});

test("admins can retrieve orders belonging to other users", async (t) => {
  t.mock.method(orderRepository, "findById", async (id) => ({
    id,
    userId: "another-user",
    items: [],
  }));

  const response = await fetch(`${baseUrl}/orders/${orderId}`, {
    headers: { authorization: `Bearer ${adminToken}` },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.order.userId, "another-user");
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
