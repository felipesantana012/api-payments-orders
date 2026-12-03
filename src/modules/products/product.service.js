const { productRepository } = require("./product.repository");

class ProductService {
  listVisibleTo(user) {
    return user.role === "admin"
      ? productRepository.listAll()
      : productRepository.listActive();
  }
}

const productService = new ProductService();

module.exports = { productService };
