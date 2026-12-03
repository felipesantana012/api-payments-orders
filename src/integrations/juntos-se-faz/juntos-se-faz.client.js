const { z } = require("zod");
const { env } = require("../../config/env");
const {
  BadGatewayError,
  ServiceUnavailableError,
} = require("../../errors/app-error");

const gatewayPaymentSchema = z
  .object({
    id: z.string().min(1),
    reference: z.string().min(1),
    amount: z.number().finite().positive(),
    currency: z.string().length(3),
    method: z.string().min(1),
    status: z.enum(["pending", "approved", "declined", "failed"]),
    pix_code: z.string().min(1),
    environment: z.string().min(1),
    simulated: z.boolean(),
  })
  .passthrough();

const gatewayApprovalSchema = z
  .object({
    id: z.string().min(1),
    type: z.literal("payments"),
    status: z.literal("approved"),
    environment: z.literal("staging"),
    simulated: z.literal(true),
  })
  .passthrough();

class JuntosSeFazClient {
  async post(path, input) {
    const token = env.JUNTOS_SE_FAZ_API_TOKEN;

    if (!token) {
      throw new ServiceUnavailableError(
        "A integração com o gateway de pagamento não está configurada",
      );
    }

    let response;

    try {
      response = await fetch(
        `${env.JUNTOS_SE_FAZ_API_URL.replace(/\/+$/, "")}${path}`,
        {
          method: "POST",
          headers: {
            authorization: `Bearer ${token}`,
            "content-type": "application/json",
          },
          body: JSON.stringify(input),
          signal: AbortSignal.timeout(10000),
        },
      );
    } catch (error) {
      const message =
        error.name === "AbortError" || error.name === "TimeoutError"
          ? "Tempo limite excedido ao comunicar com o gateway de pagamento"
          : "Não foi possível comunicar com o gateway de pagamento";
      throw new BadGatewayError(message, { outcomeUnknown: true });
    }

    if (!response.ok) {
      throw new BadGatewayError(
        `O gateway de pagamento respondeu com HTTP ${response.status}`,
        { outcomeUnknown: response.status >= 500 },
      );
    }

    let body;

    try {
      body = await response.json();
    } catch {
      throw new BadGatewayError("O gateway retornou uma resposta inválida", {
        outcomeUnknown: true,
      });
    }

    return body;
  }

  async createPayment(input) {
    const body = await this.post("/payments", input);
    const parsed = gatewayPaymentSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadGatewayError("O gateway retornou uma resposta inválida", {
        outcomeUnknown: true,
      });
    }

    const gatewayPayment = parsed.data;

    if (
      gatewayPayment.reference !== input.reference ||
      gatewayPayment.currency !== input.currency ||
      gatewayPayment.method !== input.method ||
      Math.round(gatewayPayment.amount * 100) !==
        Math.round(input.amount * 100)
    ) {
      throw new BadGatewayError(
        "Os dados retornados pelo gateway não correspondem ao pagamento",
        { outcomeUnknown: true },
      );
    }

    return {
      providerPaymentId: gatewayPayment.id,
      status: gatewayPayment.status,
      pixCode: gatewayPayment.pix_code,
      providerEnvironment: gatewayPayment.environment,
      providerSimulated: gatewayPayment.simulated,
    };
  }

  async approvePayment(providerPaymentId, reason) {
    const body = await this.post(
      `/payments/${encodeURIComponent(providerPaymentId)}/approve`,
      { reason },
    );
    const parsed = gatewayApprovalSchema.safeParse(body);

    if (!parsed.success || parsed.data.id !== providerPaymentId) {
      throw new BadGatewayError(
        "O gateway não confirmou uma aprovação simulada válida",
        { outcomeUnknown: true },
      );
    }

    return {
      providerPaymentId: parsed.data.id,
      status: parsed.data.status,
      providerEnvironment: parsed.data.environment,
      providerSimulated: parsed.data.simulated,
    };
  }
}

const juntosSeFazClient = new JuntosSeFazClient();

module.exports = { juntosSeFazClient };
