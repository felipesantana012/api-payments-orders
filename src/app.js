const express = require('express');
const helmet = require('helmet');
const { authRoutes } = require('./modules/auth/auth.routes');
const { orderRoutes } = require('./modules/orders/order.routes');
const { productRoutes } = require('./modules/products/product.routes');
const { paymentRoutes } = require('./modules/payments/payment.routes');
const { errorHandler } = require('./middleware/error-handler');
const { requestLogger } = require('./middleware/request-logger');
const { env } = require('./config/env');
const openApiSpec = require('./docs/openapi.json');
const { swaggerUiPage } = require('./docs/swagger-ui-page');

function createApp() {
  const app = express();

  app.use(requestLogger);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      hsts: env.NODE_ENV === 'production' ? undefined : false,
    }),
  );
  app.use(express.json({ limit: '10kb' }));

  app.get('/', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.get('/docs/openapi.json', (_req, res) => {
    res.status(200).json(openApiSpec);
  });
  app.get(['/docs', '/docs/'], (_req, res) => {
    res.type('html').send(swaggerUiPage);
  });

  app.use('/auth', authRoutes);
  app.use('/products', productRoutes);
  app.use('/orders', orderRoutes);
  app.use('/payments', paymentRoutes);

  app.use((_req, res) => {
    res
      .status(404)
      .json({ error: 'not_found', message: 'Rota não encontrada' });
  });

  app.use(errorHandler);

  return app;
}

const app = createApp();
app.createApp = createApp;

module.exports = app;
