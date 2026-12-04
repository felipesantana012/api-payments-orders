const { sequelize } = require("../../database/sequelize");
const { createPagination } = require("../../common/pagination");
const { Order } = require("./order.model");
const { OrderItem } = require("./order-item.model");
const { Payment } = require("../payments/payment.model");

class OrderRepository {
  createWithItems(orderData) {
    return sequelize.transaction(async (transaction) => {
      const order = await Order.create(
        {
          userId: orderData.userId,
          status: "pending_payment",
          totalAmountCents: orderData.totalAmountCents,
          currency: orderData.currency,
        },
        { transaction },
      );
      const items = await OrderItem.bulkCreate(
        orderData.items.map((item) => ({
          ...item,
          orderId: order.id,
        })),
        { transaction },
      );

      return {
        ...order.toJSON(),
        items: items.map((item) => item.toJSON()),
      };
    });
  }

  findAll(filters, pagination) {
    return this.findMany({}, filters, pagination);
  }

  findAllForUser(userId, filters, pagination) {
    return this.findMany({ userId }, filters, pagination);
  }

  async findById(id) {
    const result = await this.findMany({ id }, {}, { page: 1, limit: 1 });
    return result.orders[0] ?? null;
  }

  async findByIdForUser(id, userId) {
    const result = await this.findMany(
      { id, userId },
      {},
      { page: 1, limit: 1 },
    );
    return result.orders[0] ?? null;
  }

  async findMany(
    where = {},
    filters = {},
    pagination = { page: 1, limit: 20 },
  ) {
    const { page, limit } = pagination;
    const orderWhere = { ...where };

    if (filters.status) {
      orderWhere.status = filters.status;
    }

    const include = filters.paymentStatus
      ? [
          {
            model: Payment,
            as: "payments",
            attributes: [],
            required: true,
            where: { status: filters.paymentStatus },
          },
        ]
      : [];
    const { count, rows } = await Order.findAndCountAll({
      where: orderWhere,
      include,
      distinct: true,
      order: [
        ["createdAt", "DESC"],
        ["id", "DESC"],
      ],
      limit,
      offset: (page - 1) * limit,
    });

    if (rows.length === 0) {
      return {
        orders: [],
        pagination: createPagination(page, limit, count),
      };
    }

    const orderIds = rows.map((order) => order.id);
    const items = await OrderItem.findAll({
      where: { orderId: orderIds },
      order: [["createdAt", "ASC"]],
    });
    const itemsByOrderId = new Map(orderIds.map((id) => [id, []]));

    for (const item of items) {
      itemsByOrderId.get(item.orderId).push(item.toJSON());
    }

    return {
      orders: rows.map((order) => ({
        ...order.toJSON(),
        items: itemsByOrderId.get(order.id),
      })),
      pagination: createPagination(page, limit, count),
    };
  }
}

const orderRepository = new OrderRepository();

module.exports = { orderRepository };
