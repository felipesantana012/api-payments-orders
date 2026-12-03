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

  async findByIdForUser(id, userId) {
    const order = await Order.findOne({ where: { id, userId } });

    if (!order) {
      return null;
    }

    const items = await OrderItem.findAll({
      where: { orderId: id },
      order: [["createdAt", "ASC"]],
    });

    return {
      ...order.toJSON(),
      items: items.map((item) => item.toJSON()),
    };
  }
}

const orderRepository = new OrderRepository();

module.exports = { orderRepository };
