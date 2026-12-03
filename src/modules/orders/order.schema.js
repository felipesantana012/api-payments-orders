const { z } = require("zod");

const createOrderBodySchema = z
  .object({
    items: z
      .array(
        z
          .object({
            productId: z.string().uuid(),
            quantity: z.number().int().min(1).max(99),
          })
          .strict(),
      )
      .min(1)
      .max(20)
      .superRefine((items, context) => {
        const productIds = items.map((item) => item.productId);

        if (new Set(productIds).size !== productIds.length) {
          context.addIssue({
            code: "custom",
            message: "Cada produto deve aparecer uma única vez",
          });
        }
      }),
  })
  .strict();

const orderIdParamsSchema = z.object({
  orderId: z.string().uuid(),
});

module.exports = { createOrderBodySchema, orderIdParamsSchema };
