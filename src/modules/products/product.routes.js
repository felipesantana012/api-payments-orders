const { Router } = require("express");
const { asyncHandler } = require("../../middleware/async-handler");
const { authenticate } = require("../../middleware/authenticate");
const { productController } = require("./product.controller");

const productRoutes = Router();

productRoutes.use(authenticate);

productRoutes.get(
  "/",
  asyncHandler((req, res) => productController.list(req, res)),
);

module.exports = { productRoutes };
