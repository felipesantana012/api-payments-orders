const { z } = require("zod");

const loginBodySchema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(1, "Senha é obrigatória"),
});

module.exports = { loginBodySchema };
