const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");

process.env.DATABASE_URL = "mysql://test:test@localhost:3306/test";
process.env.JWT_SECRET = "test-secret-with-more-than-thirty-two-characters";
process.env.JUNTOS_SE_FAZ_API_TOKEN = "test-token-not-a-real-credential";
process.env.NODE_ENV = "test";
process.env.JUNTOS_SE_FAZ_API_URL =
  "https://www.juntosefaz.com.br/gateway/api/v1";

const { createApp } = require("../src/app");
const { env } = require("../src/config/env");
const { BadGatewayError } = require("../src/errors/app-error");
const { juntosSeFazClient } = require("../src/integrations/juntos-se-faz/juntos-se-faz.client");
const { Order } = require("../src/modules/orders/order.model");
const { Payment } = require("../src/modules/payments/payment.model");
const {
  PaymentStatusEvent,
} = require("../src/modules/payments/payment-status-event.model");
const { paymentRepository } = require("../src/modules/payments/payment.repository");
const { signAccessToken } = require("../src/modules/auth/jwt");
const { sequelize } = require("../src/database/sequelize");

const customerId = "9f5e8864-b978-4c96-bb95-60b0c1a8b7fd";
const orderId = "570ad10a-6a1e-4e4c-9908-5b2982da8a30";
const paymentId = "c9ff382a-3ca6-46ce-86b4-805f2a9919a0";
const adminId = "4a82dc82-dcb4-4a2d-b932-6e0211745439";
const customerToken = signAccessToken({
  id: customerId,
  email: "customer@example.test",
  role: "customer",
});
const adminToken = signAccessToken({
  id: adminId,
  email: "admin@example.test",
  role: "admin",
});
const processingPayment = {
  id: paymentId,
  orderId,
  method: "pix",
  amountCents: 15980,
  currency: "BRL",
  status: "processing",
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

function createPayment(body = {}, token = customerToken) {
  const headers = { "content-type": "application/json" };

  if (token) {
    headers.authorization = `Bearer ${token}`;
  }

  return fetch(`${baseUrl}/orders/${orderId}/payments`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

function approvePayment(
  body = { reason: "Sandbox test approval" },
  token = adminToken,
) {
  return fetch(`${baseUrl}/payments/${paymentId}/approve`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

async function withSandboxApproval(enabled, callback) {
  const previous = env.JUNTOS_SE_FAZ_ALLOW_SANDBOX_APPROVAL;
  env.JUNTOS_SE_FAZ_ALLOW_SANDBOX_APPROVAL = enabled;

  try {
    await callback();
  } finally {
    env.JUNTOS_SE_FAZ_ALLOW_SANDBOX_APPROVAL = previous;
  }
}

function configurePaymentMocks(t, gatewayPayment, orderStatus) {
  t.mock.method(paymentRepository, "prepareForOrder", async (input) => {
    assert.deepEqual(input, {
      orderId,
      userId: customerId,
      method: "pix",
    });
    return { kind: "created", payment: processingPayment };
  });
  t.mock.method(juntosSeFazClient, "createPayment", async (input) => {
    assert.deepEqual(input, {
      amount: 159.8,
      currency: "BRL",
      reference: paymentId,
      method: "pix",
    });
    return gatewayPayment;
  });
  t.mock.method(paymentRepository, "completeAttempt", async (id, result) => {
    assert.equal(id, paymentId);
    assert.deepEqual(result, gatewayPayment);
    return {
      payment: { ...processingPayment, ...gatewayPayment },
      orderStatus,
    };
  });
}

test("payment endpoint requires authentication", async () => {
  const response = await createPayment({}, null);

  assert.equal(response.status, 401);
});

test("customers list only their own payments", async (t) => {
  t.mock.method(
    paymentRepository,
    "findAllForUser",
    async (userId, filters, pagination) => {
      assert.equal(userId, customerId);
      assert.deepEqual(filters, {});
      assert.deepEqual(pagination, { page: 1, limit: 20 });
      return {
        payments: [{ ...processingPayment, status: "pending" }],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      };
    },
  );

  const response = await fetch(`${baseUrl}/payments`, {
    headers: { authorization: `Bearer ${customerToken}` },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.payments.length, 1);
  assert.equal(body.payments[0].status, "pending");
  assert.equal(body.pagination.total, 1);
});

test("admins can list payments from all users", async (t) => {
  t.mock.method(paymentRepository, "findAll", async () => ({
    payments: [
      { ...processingPayment, status: "pending" },
      {
        ...processingPayment,
        id: "a93c4afe-39df-448a-8caf-1067bd49752a",
        orderId: "d3bd8265-e92d-4c44-9570-88fb6f4f65f3",
        status: "approved",
      },
    ],
    pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
  }));

  const response = await fetch(`${baseUrl}/payments`, {
    headers: { authorization: `Bearer ${adminToken}` },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.payments.length, 2);
});

test("payment listing filters by status and order with pagination", async (t) => {
  t.mock.method(
    paymentRepository,
    "findAllForUser",
    async (userId, filters, pagination) => {
      assert.equal(userId, customerId);
      assert.deepEqual(filters, {
        status: "approved",
        orderId,
      });
      assert.deepEqual(pagination, { page: 3, limit: 10 });
      return {
        payments: [{ ...processingPayment, status: "approved" }],
        pagination: { page: 3, limit: 10, total: 21, totalPages: 3 },
      };
    },
  );

  const response = await fetch(
    `${baseUrl}/payments?status=approved&orderId=${orderId}&page=3&limit=10`,
    { headers: { authorization: `Bearer ${customerToken}` } },
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.payments[0].status, "approved");
  assert.deepEqual(body.pagination, {
    page: 3,
    limit: 10,
    total: 21,
    totalPages: 3,
  });
});

test("customers cannot retrieve another user's payment by ID", async (t) => {
  t.mock.method(paymentRepository, "findByIdForUserId", async (id, userId) => {
    assert.equal(id, paymentId);
    assert.equal(userId, customerId);
    return null;
  });

  const response = await fetch(`${baseUrl}/payments/${paymentId}`, {
    headers: { authorization: `Bearer ${customerToken}` },
  });
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.error, "not_found");
});

test("admins can retrieve payments from any user", async (t) => {
  t.mock.method(paymentRepository, "findById", async (id) => ({
    ...processingPayment,
    id,
    status: "approved",
  }));

  const response = await fetch(`${baseUrl}/payments/${paymentId}`, {
    headers: { authorization: `Bearer ${adminToken}` },
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.payment.id, paymentId);
  assert.equal(body.payment.status, "approved");
});

test("only admins can invoke the sandbox payment approval", async (t) => {
  t.mock.method(juntosSeFazClient, "approvePayment", async () => {
    assert.fail("Customers must not invoke the gateway approval");
  });

  const response = await approvePayment(
    { reason: "Sandbox test approval" },
    customerToken,
  );
  const body = await response.json();

  assert.equal(response.status, 403);
  assert.equal(body.error, "forbidden");
});

test("sandbox payment approval is disabled unless explicitly enabled", async (t) => {
  await withSandboxApproval(false, async () => {
    t.mock.method(paymentRepository, "findById", async () => {
      assert.fail("A disabled approval must not read or update payments");
    });

    const response = await approvePayment();
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.equal(body.error, "service_unavailable");
  });
});

test("sandbox payment approval can be enabled in production", async (t) => {
  const previousNodeEnv = env.NODE_ENV;
  env.NODE_ENV = "production";

  try {
    await withSandboxApproval(true, async () => {
      t.mock.method(paymentRepository, "findById", async () => ({
        ...processingPayment,
        status: "pending",
        providerPaymentId: "payments_test_123",
      }));
      t.mock.method(juntosSeFazClient, "approvePayment", async () => ({
        providerPaymentId: "payments_test_123",
        status: "approved",
        providerEnvironment: "staging",
        providerSimulated: true,
      }));
      t.mock.method(paymentRepository, "approvePendingByAdmin", async () => ({
        payment: { ...processingPayment, status: "approved" },
        order: { id: orderId, status: "paid" },
      }));

      const response = await approvePayment();
      const body = await response.json();

      assert.equal(response.status, 200);
      assert.equal(body.payment.status, "approved");
      assert.equal(body.order.status, "paid");
    });
  } finally {
    env.NODE_ENV = previousNodeEnv;
  }
});

test("admins can approve a pending payment through the staging gateway", async (t) => {
  await withSandboxApproval(true, async () => {
    const reason = "Sandbox test approval";
    const gatewayPayment = {
      providerPaymentId: "payments_test_123",
      status: "approved",
      providerEnvironment: "staging",
      providerSimulated: true,
    };
    t.mock.method(paymentRepository, "findById", async (id) => {
      assert.equal(id, paymentId);
      return {
        ...processingPayment,
        id,
        status: "pending",
        providerPaymentId: gatewayPayment.providerPaymentId,
      };
    });
    t.mock.method(juntosSeFazClient, "approvePayment", async (id, inputReason) => {
      assert.equal(id, gatewayPayment.providerPaymentId);
      assert.equal(inputReason, reason);
      return gatewayPayment;
    });
    t.mock.method(
      paymentRepository,
      "approvePendingByAdmin",
      async (input) => {
        assert.deepEqual(input, {
          paymentId,
          adminId,
          reason,
          gatewayPayment,
        });
        return {
          payment: {
            ...processingPayment,
            status: "approved",
            providerPaymentId: gatewayPayment.providerPaymentId,
          },
          order: { id: orderId, status: "paid" },
        };
      },
    );

    const response = await approvePayment({ reason });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.payment.status, "approved");
    assert.equal(body.order.status, "paid");
  });
});

test("an admin cannot approve a payment that is no longer pending", async (t) => {
  await withSandboxApproval(true, async () => {
    t.mock.method(paymentRepository, "findById", async () => ({
      ...processingPayment,
      status: "approved",
      providerPaymentId: "payments_test_123",
    }));
    t.mock.method(juntosSeFazClient, "approvePayment", async () => {
      assert.fail("A non-pending payment must not be sent to the gateway");
    });

    const response = await approvePayment();
    const body = await response.json();

    assert.equal(response.status, 409);
    assert.equal(body.error, "conflict");
  });
});

test("sandbox approval requires a valid reason", async () => {
  const response = await approvePayment({ reason: " " });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error, "validation_error");
});

test("payment creation rejects a client-supplied status", async (t) => {
  t.mock.method(juntosSeFazClient, "createPayment", async () => {
    assert.fail("Gateway must not be called for invalid client input");
  });

  const response = await createPayment({ method: "pix", status: "approved" });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error, "validation_error");
});

test("payment creation persists the gateway response and keeps pending orders unpaid", async (t) => {
  const gatewayPayment = {
    providerPaymentId: "payments_test_123",
    status: "pending",
    pixCode: "SIMULATED_PIX_NOT_PAYABLE_payments_test_123",
    providerEnvironment: "staging",
    providerSimulated: true,
  };
  configurePaymentMocks(t, gatewayPayment, "pending_payment");

  const response = await createPayment();
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.payment.status, "pending");
  assert.equal(body.payment.providerPaymentId, gatewayPayment.providerPaymentId);
  assert.equal(body.payment.providerSimulated, true);
  assert.equal(body.order.status, "pending_payment");
});

test("an approved gateway response marks the order paid", async (t) => {
  const gatewayPayment = {
    providerPaymentId: "payments_test_approved",
    status: "approved",
    pixCode: "SIMULATED_PIX_NOT_PAYABLE_payments_test_approved",
    providerEnvironment: "staging",
    providerSimulated: true,
  };
  configurePaymentMocks(t, gatewayPayment, "paid");

  const response = await createPayment();
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.payment.status, "approved");
  assert.equal(body.order.status, "paid");
});

test("declined gateway payments leave the order available for another attempt", async (t) => {
  const gatewayPayment = {
    providerPaymentId: "payments_test_declined",
    status: "declined",
    pixCode: "SIMULATED_PIX_NOT_PAYABLE_payments_test_declined",
    providerEnvironment: "staging",
    providerSimulated: true,
  };
  configurePaymentMocks(t, gatewayPayment, "pending_payment");

  const response = await createPayment();
  const body = await response.json();

  assert.equal(response.status, 201);
  assert.equal(body.payment.status, "declined");
  assert.equal(body.order.status, "pending_payment");
});

test("gateway errors mark the local attempt failed and return an explicit error", async (t) => {
  t.mock.method(paymentRepository, "prepareForOrder", async () => ({
    kind: "created",
    payment: processingPayment,
  }));
  t.mock.method(juntosSeFazClient, "createPayment", async () => {
    throw new BadGatewayError();
  });
  t.mock.method(paymentRepository, "markFailed", async (id, code) => {
    assert.equal(id, paymentId);
    assert.equal(code, "payment_gateway_error");
  });

  const response = await createPayment();
  const body = await response.json();

  assert.equal(response.status, 502);
  assert.equal(body.error, "payment_gateway_error");
});

test("uncertain gateway outcomes are retained and cannot be retried automatically", async (t) => {
  t.mock.method(paymentRepository, "prepareForOrder", async () => ({
    kind: "created",
    payment: processingPayment,
  }));
  t.mock.method(juntosSeFazClient, "createPayment", async () => {
    throw new BadGatewayError("Gateway timeout", { outcomeUnknown: true });
  });
  t.mock.method(paymentRepository, "markUnknown", async (id, code) => {
    assert.equal(id, paymentId);
    assert.equal(code, "payment_gateway_error");
  });

  const response = await createPayment();
  const body = await response.json();

  assert.equal(response.status, 502);
  assert.equal(body.error, "payment_gateway_error");
});

test("a pending payment cannot be submitted to the gateway twice", async (t) => {
  t.mock.method(paymentRepository, "prepareForOrder", async () => ({
    kind: "payment_exists",
  }));
  t.mock.method(juntosSeFazClient, "createPayment", async () => {
    assert.fail("An active payment must not be submitted again");
  });

  const response = await createPayment();
  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.error, "conflict");
});

test("payment status can only be retrieved by the order owner", async (t) => {
  t.mock.method(paymentRepository, "findByIdForUser", async (id, order, user) => {
    assert.equal(id, paymentId);
    assert.equal(order, orderId);
    assert.equal(user, customerId);
    return { ...processingPayment, status: "pending" };
  });

  const response = await fetch(
    `${baseUrl}/orders/${orderId}/payments/${paymentId}`,
    { headers: { authorization: `Bearer ${customerToken}` } },
  );
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.payment.status, "pending");
});

test("Juntos Se Faz client sends a server-built Pix request with Bearer authentication", async (t) => {
  const input = {
    amount: 159.8,
    currency: "BRL",
    reference: paymentId,
    method: "pix",
  };
  let requestOptions;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.match(url, /\/payments$/);
    requestOptions = options;
    return new Response(
      JSON.stringify({
        id: "payments_test_123",
        reference: paymentId,
        amount: 159.8,
        currency: "BRL",
        method: "pix",
        status: "pending",
        pix_code: "SIMULATED_PIX_NOT_PAYABLE_payments_test_123",
        environment: "staging",
        simulated: true,
      }),
      { status: 201, headers: { "content-type": "application/json" } },
    );
  });

  const result = await juntosSeFazClient.createPayment(input);
  const requestBody = JSON.parse(requestOptions.body);

  assert.equal(requestOptions.method, "POST");
  assert.equal(
    requestOptions.headers.authorization,
    `Bearer ${env.JUNTOS_SE_FAZ_API_TOKEN}`,
  );
  assert.deepEqual(requestBody, input);
  assert.equal("status" in requestBody, false);
  assert.equal(result.status, "pending");
  assert.equal(result.providerSimulated, true);
});

test("Juntos Se Faz client accepts only matching simulated staging approvals", async (t) => {
  let requestUrl;
  let requestOptions;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requestUrl = url;
    requestOptions = options;
    return new Response(
      JSON.stringify({
        id: "payments_test_123",
        type: "payments",
        status: "approved",
        environment: "staging",
        simulated: true,
        created_at: "2026-01-01T12:00:00.000Z",
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  });

  const result = await juntosSeFazClient.approvePayment(
    "payments_test_123",
    "Sandbox test approval",
  );

  assert.equal(
    requestUrl,
    `${env.JUNTOS_SE_FAZ_API_URL}/payments/payments_test_123/approve`,
  );
  assert.deepEqual(JSON.parse(requestOptions.body), {
    reason: "Sandbox test approval",
  });
  assert.equal(requestOptions.headers.authorization, `Bearer ${env.JUNTOS_SE_FAZ_API_TOKEN}`);
  assert.deepEqual(result, {
    providerPaymentId: "payments_test_123",
    status: "approved",
    providerEnvironment: "staging",
    providerSimulated: true,
  });
});

test("Juntos Se Faz client rejects approvals not confirmed as simulated staging results", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    new Response(
      JSON.stringify({
        id: "payments_test_123",
        type: "payments",
        status: "approved",
        environment: "production",
        simulated: false,
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    ),
  );

  await assert.rejects(
    () =>
      juntosSeFazClient.approvePayment(
        "payments_test_123",
        "Sandbox test approval",
      ),
    (error) =>
      error.statusCode === 502 &&
      error.code === "payment_gateway_error" &&
      error.outcomeUnknown === true,
  );
});

test("Juntos Se Faz errors are mapped to a gateway error without leaking its body", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ error: "invalid_token" }), { status: 401 }),
  );

  await assert.rejects(
    () =>
      juntosSeFazClient.createPayment({
        amount: 159.8,
        currency: "BRL",
        reference: paymentId,
        method: "pix",
      }),
    (error) =>
      error.statusCode === 502 &&
      error.code === "payment_gateway_error" &&
      !error.message.includes("invalid_token"),
  );
});

test("approved payment transitions are persisted with the order status", async (t) => {
  const paymentRecord = {
    id: paymentId,
    orderId,
    status: "processing",
    async update(values) {
      Object.assign(this, values);
      return this;
    },
    toJSON() {
      return { id: this.id, orderId: this.orderId, status: this.status };
    },
  };
  const orderRecord = {
    status: "pending_payment",
    async update(values) {
      Object.assign(this, values);
      return this;
    },
  };
  t.mock.method(sequelize, "transaction", async (callback) =>
    callback({ LOCK: { UPDATE: "UPDATE" } }),
  );
  t.mock.method(Payment, "findByPk", async () => paymentRecord);
  t.mock.method(Order, "findByPk", async () => orderRecord);

  const result = await paymentRepository.completeAttempt(paymentId, {
    providerPaymentId: "payments_test_approved",
    status: "approved",
    pixCode: "SIMULATED_PIX_NOT_PAYABLE",
    providerEnvironment: "staging",
    providerSimulated: true,
  });

  assert.equal(result.payment.status, "approved");
  assert.equal(result.orderStatus, "paid");
  assert.equal(orderRecord.status, "paid");
});

test("admin approval atomically updates payment, order, and audit event", async (t) => {
  const transaction = { LOCK: { UPDATE: "UPDATE" } };
  const paymentRecord = {
    id: paymentId,
    orderId,
    providerPaymentId: "payments_test_123",
    status: "pending",
    async update(values, options) {
      assert.equal(options.transaction, transaction);
      Object.assign(this, values);
      return this;
    },
    toJSON() {
      return { id: this.id, orderId: this.orderId, status: this.status };
    },
  };
  const orderRecord = {
    id: orderId,
    status: "pending_payment",
    async update(values, options) {
      assert.equal(options.transaction, transaction);
      Object.assign(this, values);
      return this;
    },
    toJSON() {
      return { id: this.id, status: this.status };
    },
  };
  const gatewayPayment = {
    providerPaymentId: "payments_test_123",
    status: "approved",
    providerEnvironment: "staging",
    providerSimulated: true,
  };
  let auditEvent;
  t.mock.method(sequelize, "transaction", async (callback) =>
    callback(transaction),
  );
  t.mock.method(Payment, "findByPk", async (id, options) => {
    assert.equal(id, paymentId);
    assert.equal(options.transaction, transaction);
    return paymentRecord;
  });
  t.mock.method(Order, "findByPk", async (id, options) => {
    assert.equal(id, orderId);
    assert.equal(options.transaction, transaction);
    return orderRecord;
  });
  t.mock.method(PaymentStatusEvent, "create", async (event, options) => {
    assert.equal(options.transaction, transaction);
    auditEvent = event;
    return event;
  });

  const result = await paymentRepository.approvePendingByAdmin({
    paymentId,
    adminId,
    reason: "Sandbox test approval",
    gatewayPayment,
  });

  assert.equal(result.payment.status, "approved");
  assert.equal(result.order.status, "paid");
  assert.deepEqual(auditEvent, {
    paymentId,
    actorUserId: adminId,
    fromStatus: "pending",
    toStatus: "approved",
    source: "sandbox_admin_approval",
    reason: "Sandbox test approval",
  });
});
