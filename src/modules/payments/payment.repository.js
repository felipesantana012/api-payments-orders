const { Op } = require("sequelize");
const { sequelize } = require("../../database/sequelize");
const { createPagination } = require("../../common/pagination");
const { ConflictError, NotFoundError } = require("../../errors/app-error");
const { Order } = require("../orders/order.model");
const { Payment } = require("./payment.model");
const { PaymentStatusEvent } = require("./payment-status-event.model");

class PaymentRepository {
  async prepareForOrder({ orderId, userId, method }) {
    return sequelize.transaction(async (transaction) => {
      const order = await Order.findOne({
        where: { id: orderId, userId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!order) {
        return { kind: "not_found" };
      }

      if (order.status !== "pending_payment") {
        return { kind: "order_not_payable" };
      }

      const activePayment = await Payment.findOne({
        where: {
          orderId,
          status: { [Op.in]: ["processing", "pending", "unknown"] },
        },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (activePayment) {
        return { kind: "payment_exists" };
      }

      const payment = await Payment.create(
        {
          orderId,
          method,
          amountCents: order.totalAmountCents,
          currency: order.currency,
          status: "processing",
        },
        { transaction },
      );

      return { kind: "created", payment: payment.toJSON() };
    });
  }

  async completeAttempt(paymentId, gatewayPayment) {
    return sequelize.transaction(async (transaction) => {
      const payment = await Payment.findByPk(paymentId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!payment) {
        throw new NotFoundError("Pagamento não encontrado");
      }

      if (payment.status !== "processing") {
        throw new ConflictError("A tentativa de pagamento já foi finalizada");
      }

      const order = await Order.findByPk(payment.orderId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!order) {
        throw new NotFoundError("Pedido não encontrado");
      }

      await payment.update(
        {
          providerPaymentId: gatewayPayment.providerPaymentId,
          status: gatewayPayment.status,
          pixCode: gatewayPayment.pixCode,
          providerEnvironment: gatewayPayment.providerEnvironment,
          providerSimulated: gatewayPayment.providerSimulated,
          failureCode: null,
        },
        { transaction },
      );

      if (
        gatewayPayment.status === "approved" &&
        order.status === "pending_payment"
      ) {
        await order.update({ status: "paid" }, { transaction });
      }

      return {
        payment: payment.toJSON(),
        orderStatus: order.status,
      };
    });
  }

  async approvePendingByAdmin({
    paymentId,
    adminId,
    reason,
    gatewayPayment,
  }) {
    return sequelize.transaction(async (transaction) => {
      const payment = await Payment.findByPk(paymentId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!payment) {
        throw new NotFoundError("Pagamento não encontrado");
      }

      if (payment.status !== "pending") {
        throw new ConflictError(
          "Somente pagamentos pendentes podem ser aprovados",
        );
      }

      if (
        !payment.providerPaymentId ||
        payment.providerPaymentId !== gatewayPayment.providerPaymentId
      ) {
        throw new ConflictError(
          "A aprovação do gateway não corresponde a este pagamento",
        );
      }

      const order = await Order.findByPk(payment.orderId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (!order) {
        throw new NotFoundError("Pedido do pagamento não encontrado");
      }

      if (order.status !== "pending_payment") {
        throw new ConflictError(
          "Somente pedidos aguardando pagamento podem ser aprovados",
        );
      }

      await payment.update(
        {
          status: "approved",
          providerEnvironment: gatewayPayment.providerEnvironment,
          providerSimulated: gatewayPayment.providerSimulated,
          failureCode: null,
        },
        { transaction },
      );
      await order.update({ status: "paid" }, { transaction });
      await PaymentStatusEvent.create(
        {
          paymentId: payment.id,
          actorUserId: adminId,
          fromStatus: "pending",
          toStatus: "approved",
          source: "sandbox_admin_approval",
          reason,
        },
        { transaction },
      );

      return {
        payment: payment.toJSON(),
        order: order.toJSON(),
      };
    });
  }

  async markFailed(paymentId, failureCode) {
    const [updatedCount] = await Payment.update(
      { status: "failed", failureCode },
      { where: { id: paymentId, status: "processing" } },
    );

    if (updatedCount !== 1) {
      throw new ConflictError("A tentativa de pagamento já foi finalizada");
    }
  }

  async markUnknown(paymentId, failureCode) {
    const [updatedCount] = await Payment.update(
      { status: "unknown", failureCode },
      { where: { id: paymentId, status: "processing" } },
    );

    if (updatedCount !== 1) {
      throw new ConflictError("A tentativa de pagamento já foi finalizada");
    }
  }

  async findByIdForUser(paymentId, orderId, userId) {
    const order = await Order.findOne({ where: { id: orderId, userId } });

    if (!order) {
      return null;
    }

    const payment = await Payment.findOne({ where: { id: paymentId, orderId } });
    return payment ? payment.toJSON() : null;
  }

  async findByIdForOrder(paymentId, orderId) {
    const payment = await Payment.findOne({ where: { id: paymentId, orderId } });
    return payment ? payment.toJSON() : null;
  }

  async findById(paymentId) {
    const payment = await Payment.findByPk(paymentId);
    return payment ? payment.toJSON() : null;
  }

  async findByIdForUserId(paymentId, userId) {
    const payment = await Payment.findOne({
      where: { id: paymentId },
      include: [
        {
          model: Order,
          as: "order",
          attributes: [],
          required: true,
          where: { userId },
        },
      ],
    });

    return payment ? payment.toJSON() : null;
  }

  findAll(filters, pagination) {
    return this.findMany({ filters, pagination });
  }

  findAllForUser(userId, filters, pagination) {
    return this.findMany({ userId, filters, pagination });
  }

  async findMany({
    userId,
    filters = {},
    pagination = { page: 1, limit: 20 },
  }) {
    const { page, limit } = pagination;
    const where = {};

    if (filters.status) {
      where.status = filters.status;
    }
    if (filters.orderId) {
      where.orderId = filters.orderId;
    }

    const include = userId
      ? [
          {
            model: Order,
            as: "order",
            attributes: [],
            required: true,
            where: { userId },
          },
        ]
      : [];
    const { count, rows } = await Payment.findAndCountAll({
      where,
      include,
      distinct: true,
      order: [
        ["createdAt", "DESC"],
        ["id", "DESC"],
      ],
      limit,
      offset: (page - 1) * limit,
    });

    return {
      payments: rows.map((payment) => payment.toJSON()),
      pagination: createPagination(page, limit, count),
    };
  }
}

const paymentRepository = new PaymentRepository();

module.exports = { paymentRepository };
