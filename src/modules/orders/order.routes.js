const { Router } = require("express");
const { authenticate } = require("../../middleware/authenticate");
const { asyncHandler } = require("../../middleware/async-handler");
const { orderController } = require("./order.controller");
const { paymentController } = require("../payments/payment.controller");

const orderRoutes = Router();

orderRoutes.use(authenticate);
orderRoutes.post(
  "/",
  asyncHandler((req, res) => orderController.create(req, res)),
);
orderRoutes.get(
  "/",
  asyncHandler((req, res) => orderController.list(req, res)),
);
orderRoutes.get(
  "/:orderId",
  asyncHandler((req, res) => orderController.getById(req, res)),
);
orderRoutes.post(
  "/:orderId/payments",
  asyncHandler((req, res) => paymentController.create(req, res)),
);
orderRoutes.get(
  "/:orderId/payments/:paymentId",
  asyncHandler((req, res) => paymentController.getByOrder(req, res)),
);

module.exports = { orderRoutes };
