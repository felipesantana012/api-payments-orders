const { Router } = require("express");
const { authenticate } = require("../../middleware/authenticate");
const { authorizeRoles } = require("../../middleware/authorize-roles");
const { asyncHandler } = require("../../middleware/async-handler");
const { paymentController } = require("./payment.controller");

const paymentRoutes = Router();

paymentRoutes.use(authenticate);
paymentRoutes.get(
  "/",
  asyncHandler((req, res) => paymentController.list(req, res)),
);
paymentRoutes.get(
  "/:paymentId",
  asyncHandler((req, res) => paymentController.getById(req, res)),
);
paymentRoutes.post(
  "/:paymentId/approve",
  authorizeRoles("admin"),
  asyncHandler((req, res) => paymentController.approve(req, res)),
);

module.exports = { paymentRoutes };
