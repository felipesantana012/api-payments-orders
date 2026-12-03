const { Op } = require("sequelize");
const { Product } = require("./product.model");

class ProductRepository {
  listActive() {
    return Product.findAll({
      where: { isActive: true },
      order: [["name", "ASC"]],
    });
  }

  listAll() {
    return Product.findAll({
      order: [["name", "ASC"]],
    });
  }

  findActiveByIds(ids) {
    return Product.findAll({
      where: {
        id: { [Op.in]: ids },
        isActive: true,
      },
    });
  }
}

const productRepository = new ProductRepository();

module.exports = { productRepository };
