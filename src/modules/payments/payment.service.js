const {
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
} = require("../../errors/app-error");
const { env } = require("../../config/env");
const { juntosSeFazClient } = require("../../integrations/juntos-se-faz/juntos-se-faz.client");
const { paymentRepository } = require("./payment.repository");

class PaymentService {
  listVisibleTo(user) {
    return user.role === "admin"
      ? paymentRepository.findAll()
      : paymentRepository.findAllForUser(user.id);
  }

  async createForOrder(orderId, userId, input) {
    const preparation = await paymentRepository.prepareForOrder({
      orderId,
      userId,
      method: input.method,
    });

    if (preparation.kind === "not_found") {
      throw new NotFoundError("Pedido não encontrado");
    }

    if (preparation.kind === "order_not_payable") {
      throw new ConflictError("O pedido não está aguardando pagamento");
    }

    if (preparation.kind === "payment_exists") {
      throw new ConflictError(
        "Já existe um pagamento em processamento ou aguardando confirmação",
      );
    }

    const { payment } = preparation;
    let gatewayPayment;

    try {
      gatewayPayment = await juntosSeFazClient.createPayment({
        amount: payment.amountCents / 100,
        currency: payment.currency,
        reference: payment.id,
        method: payment.method,
      });
    } catch (error) {
      const failureCode = error.code || "payment_gateway_error";

      if (error.outcomeUnknown) {
        await paymentRepository.markUnknown(payment.id, failureCode);
      } else {
        await paymentRepository.markFailed(payment.id, failureCode);
      }

      throw error;
    }

    return paymentRepository.completeAttempt(payment.id, gatewayPayment);
  }

  async getByIdForPrincipal(paymentId, principal) {
    const payment =
      principal.role === "admin"
        ? await paymentRepository.findById(paymentId)
        : await paymentRepository.findByIdForUserId(
            paymentId,
            principal.id,
          );

    if (!payment) {
      throw new NotFoundError("Pagamento não encontrado");
    }

    return payment;
  }

  async getByIdForOrder(paymentId, orderId, principal) {
    const payment =
      principal.role === "admin"
        ? await paymentRepository.findByIdForOrder(paymentId, orderId)
        : await paymentRepository.findByIdForUser(
            paymentId,
            orderId,
            principal.id,
          );

    if (!payment) {
      throw new NotFoundError("Pagamento não encontrado");
    }

    return payment;
  }

  async approvePendingForAdmin(paymentId, adminId, reason) {
    const configuredApiUrl = env.JUNTOS_SE_FAZ_API_URL.replace(/\/+$/, "");
    const sandboxApiUrl = "https://www.juntosefaz.com.br/gateway/api/v1";

    if (
      !env.JUNTOS_SE_FAZ_ALLOW_SANDBOX_APPROVAL ||
      configuredApiUrl !== sandboxApiUrl
    ) {
      throw new ServiceUnavailableError(
        "A aprovação simulada está desabilitada ou o gateway não está configurado para staging",
      );
    }

    const payment = await paymentRepository.findById(paymentId);
    if (!payment) {
      throw new NotFoundError("Pagamento não encontrado");
    }

    if (payment.status !== "pending") {
      throw new ConflictError(
        "Somente pagamentos pendentes podem ser aprovados",
      );
    }

    if (!payment.providerPaymentId) {
      throw new ConflictError(
        "O pagamento não possui identificador no gateway",
      );
    }

    const gatewayPayment = await juntosSeFazClient.approvePayment(
      payment.providerPaymentId,
      reason,
    );

    return paymentRepository.approvePendingByAdmin({
      paymentId,
      adminId,
      reason,
      gatewayPayment,
    });
  }
}

const paymentService = new PaymentService();

module.exports = { paymentService };
