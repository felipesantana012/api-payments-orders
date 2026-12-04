const dotenv = require('dotenv');
const { z } = require('zod');
const { logger } = require('../common/logger');

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET deve ter pelo menos 32 caracteres'),
  JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(3600),
  JUNTOS_SE_FAZ_API_TOKEN: z.string().trim().min(1).optional(),
  JUNTOS_SE_FAZ_API_URL: z.string().url(),
  JUNTOS_SE_FAZ_ALLOW_SANDBOX_APPROVAL: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  logger.error('configuration.invalid', {
    fields: Object.keys(parsed.error.flatten().fieldErrors),
  });
  process.exit(1);
}

module.exports = { env: parsed.data };
