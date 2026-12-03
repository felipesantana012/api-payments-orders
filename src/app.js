const express = require('express');
const { authRoutes } = require('./modules/auth/auth.routes');
const { orderRoutes } = require('./modules/orders/order.routes');
const { productRoutes } = require('./modules/products/product.routes');
const { paymentRoutes } = require('./modules/payments/payment.routes');
const { errorHandler } = require('./middleware/error-handler');

function createApp() {
  const app = express();

  app.use(express.json());

  app.get('/', (_req, res) => {
    res.status(200).json({ status: 'ok' });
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

module.exports = { createApp };
