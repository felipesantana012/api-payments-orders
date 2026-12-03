const { sequelize } = require("../../database/sequelize");
const { Order } = require("./order.model");
const { OrderItem } = require("./order-item.model");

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

  findAll() {
    return this.findMany();
  }

  findAllForUser(userId) {
    return this.findMany({ userId });
  }

  async findById(id) {
    return (await this.findMany({ id }))[0] ?? null;
  }

  async findByIdForUser(id, userId) {
    return (await this.findMany({ id, userId }))[0] ?? null;
  }

  async findMany(where = {}) {
    const orders = await Order.findAll({
      where,
      order: [["createdAt", "DESC"]],
    });

    if (orders.length === 0) {
      return [];
    }

    const orderIds = orders.map((order) => order.id);
    const items = await OrderItem.findAll({
      where: { orderId: orderIds },
      order: [["createdAt", "ASC"]],
    });
    const itemsByOrderId = new Map(orderIds.map((id) => [id, []]));

    for (const item of items) {
      itemsByOrderId.get(item.orderId).push(item.toJSON());
    }

    return orders.map((order) => ({
      ...order.toJSON(),
      items: itemsByOrderId.get(order.id),
    }));
  }
}

const orderRepository = new OrderRepository();

module.exports = { orderRepository };
