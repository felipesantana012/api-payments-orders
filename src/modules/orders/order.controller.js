const {
  createOrderBodySchema,
  orderIdParamsSchema,
} = require("./order.schema");
const { orderService } = require("./order.service");

class OrderController {
  async create(req, res) {
    const input = createOrderBodySchema.parse(req.body);
    const order = await orderService.create(req.user.id, input);
    return res.status(201).json({ order });
  }

  async getById(req, res) {
    const { orderId } = orderIdParamsSchema.parse(req.params);
    const order = await orderService.getByIdForUser(orderId, req.user.id);
    return res.status(200).json({ order });
  }
}

const orderController = new OrderController();

module.exports = { orderController };
