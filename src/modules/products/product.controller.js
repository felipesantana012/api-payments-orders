const { productService } = require("./product.service");

class ProductController {
  async list(_req, res) {
    const products = await productService.listActive();
    return res.status(200).json({ products });
  }
}

const productController = new ProductController();

module.exports = { productController };
