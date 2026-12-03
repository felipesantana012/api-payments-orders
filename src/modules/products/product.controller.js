const { productService } = require("./product.service");

class ProductController {
  async list(req, res) {
    const products = await productService.listVisibleTo(req.user);
    return res.status(200).json({ products });
  }
}

const productController = new ProductController();

module.exports = { productController };
