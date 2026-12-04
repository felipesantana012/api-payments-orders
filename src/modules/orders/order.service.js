const { NotFoundError } = require("../../errors/app-error");
const { productRepository } = require("../products/product.repository");
const { orderRepository } = require("./order.repository");

class OrderService {
  async create(userId, input) {
    const productIds = input.items.map((item) => item.productId);
    const products = await productRepository.findActiveByIds(productIds);
    const productsById = new Map(
      products.map((product) => [product.id, product]),
    );

    if (productsById.size !== productIds.length) {
      throw new NotFoundError("Um ou mais produtos não foram encontrados");
    }

    const items = input.items.map(({ productId, quantity }) => {
      const product = productsById.get(productId);
      const unitPriceCents = product.priceCents;

      return {
        productId,
        sku: product.sku,
        productName: product.name,
        quantity,
        unitPriceCents,
        lineTotalCents: unitPriceCents * quantity,
      };
    });
    const totalAmountCents = items.reduce(
      (total, item) => total + item.lineTotalCents,
      0,
    );

    return orderRepository.createWithItems({
      userId,
      currency: "BRL",
      totalAmountCents,
      items,
    });
  }

  listVisibleTo(user, query) {
    const { page, limit, ...filters } = query;
    const pagination = { page, limit };

    return user.role === "admin"
      ? orderRepository.findAll(filters, pagination)
      : orderRepository.findAllForUser(user.id, filters, pagination);
  }

  async getVisibleById(orderId, user) {
    const order =
      user.role === "admin"
        ? await orderRepository.findById(orderId)
        : await orderRepository.findByIdForUser(orderId, user.id);

    if (!order) {
      throw new NotFoundError("Pedido não encontrado");
    }

    return order;
  }
}

const orderService = new OrderService();

module.exports = { orderService };
