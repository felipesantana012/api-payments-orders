const {
  createOrderBodySchema,
  orderIdParamsSchema,
  orderListQuerySchema,
} = require("./order.schema");
const { orderService } = require("./order.service");

class OrderController {
  async create(req, res) {
    const input = createOrderBodySchema.parse(req.body);
    const order = await orderService.create(req.user.id, input);
    return res.status(201).json({ order });
  }

  async list(req, res) {
    const query = orderListQuerySchema.parse(req.query);
    const result = await orderService.listVisibleTo(req.user, query);
    return res.status(200).json(result);
  }

  async getById(req, res) {
    const { orderId } = orderIdParamsSchema.parse(req.params);
    const order = await orderService.getVisibleById(orderId, req.user);
    return res.status(200).json({ order });
  }
}

const orderController = new OrderController();

module.exports = { orderController };
