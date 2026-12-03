const { productRepository } = require("./product.repository");

class ProductService {
  listActive() {
    return productRepository.listActive();
  }
}

const productService = new ProductService();

module.exports = { productService };
