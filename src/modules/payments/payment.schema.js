const { z } = require("zod");

const createPaymentBodySchema = z
  .object({
    method: z.enum(["pix"]).default("pix"),
  })
  .strict();

const orderPaymentParamsSchema = z.object({
  orderId: z.string().uuid(),
});

const paymentParamsSchema = z.object({
  orderId: z.string().uuid(),
  paymentId: z.string().uuid(),
});

const paymentIdParamsSchema = z.object({
  paymentId: z.string().uuid(),
});

const approvePaymentBodySchema = z
  .object({
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

module.exports = {
  createPaymentBodySchema,
  orderPaymentParamsSchema,
  paymentParamsSchema,
  paymentIdParamsSchema,
  approvePaymentBodySchema,
};
