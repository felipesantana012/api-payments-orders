const {
  createPaymentBodySchema,
  orderPaymentParamsSchema,
  paymentIdParamsSchema,
  paymentParamsSchema,
  approvePaymentBodySchema,
  paymentListQuerySchema,
} = require("./payment.schema");
const { paymentService } = require("./payment.service");

class PaymentController {
  async list(req, res) {
    const query = paymentListQuerySchema.parse(req.query);
    const result = await paymentService.listVisibleTo(req.user, query);
    return res.status(200).json(result);
  }

  async create(req, res) {
    const { orderId } = orderPaymentParamsSchema.parse(req.params);
    const input = createPaymentBodySchema.parse(req.body ?? {});
    const result = await paymentService.createForOrder(
      orderId,
      req.user.id,
      input,
    );

    return res.status(201).json({
      payment: result.payment,
      order: {
        id: orderId,
        status: result.orderStatus,
      },
    });
  }

  async getById(req, res) {
    const { paymentId } = paymentIdParamsSchema.parse(req.params);
    const payment = await paymentService.getByIdForPrincipal(
      paymentId,
      req.user,
    );

    return res.status(200).json({ payment });
  }

  async getByOrder(req, res) {
    const { orderId, paymentId } = paymentParamsSchema.parse(req.params);
    const payment = await paymentService.getByIdForOrder(
      paymentId,
      orderId,
      req.user,
    );

    return res.status(200).json({ payment });
  }

  async approve(req, res) {
    const { paymentId } = paymentIdParamsSchema.parse(req.params);
    const { reason } = approvePaymentBodySchema.parse(req.body);
    const result = await paymentService.approvePendingForAdmin(
      paymentId,
      req.user.id,
      reason,
    );

    return res.status(200).json({
      payment: result.payment,
      order: {
        id: result.order.id,
        status: result.order.status,
      },
    });
  }
}

const paymentController = new PaymentController();

module.exports = { paymentController };
