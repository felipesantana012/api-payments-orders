const { Router } = require("express");
const { authenticate } = require("../../middleware/authenticate");
const { authorizeRoles } = require("../../middleware/authorize-roles");
const { asyncHandler } = require("../../middleware/async-handler");
const { authController } = require("./auth.controller");

const authRoutes = Router();

authRoutes.post("/login", asyncHandler((req, res) => authController.login(req, res)));
authRoutes.get("/me", authenticate, (req, res) => authController.me(req, res));
authRoutes.get(
  "/admin",
  authenticate,
  authorizeRoles("admin"),
  (req, res) => authController.adminAccess(req, res),
);

module.exports = { authRoutes };
