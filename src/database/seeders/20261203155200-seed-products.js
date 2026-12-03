'use strict';

const { QueryTypes } = require('sequelize');

const products = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    sku: 'TSHIRT-001',
    name: 'Camiseta básica',
    description: 'Camiseta de algodão para demonstração do catálogo.',
    price_cents: 7990,
    is_active: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    sku: 'MUG-001',
    name: 'Caneca',
    description: 'Caneca para demonstração do catálogo.',
    price_cents: 2990,
    is_active: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    sku: 'NOTEBOOK-001',
    name: 'Caderno',
    description: 'Caderno para demonstração do catálogo.',
    price_cents: 1990,
    is_active: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    sku: 'HEADSET-001',
    name: 'Fone de ouvido',
    description: 'Fone de ouvido para demonstração do catálogo.',
    price_cents: 12990,
    is_active: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000005',
    sku: 'BOTTLE-001',
    name: 'Garrafa térmica',
    description: 'Garrafa térmica para demonstração do catálogo.',
    price_cents: 4990,
    is_active: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000006',
    sku: 'BACKPACK-001',
    name: 'Mochila urbana',
    description: 'Mochila para demonstração do catálogo.',
    price_cents: 15990,
    is_active: true,
  },
];

module.exports = {
  async up(queryInterface) {
    const existingProducts = await queryInterface.sequelize.query(
      'SELECT sku FROM products WHERE sku IN (:skus)',
      {
        replacements: { skus: products.map((product) => product.sku) },
        type: QueryTypes.SELECT,
      },
    );
    const existingSkus = new Set(
      existingProducts.map((product) => product.sku),
    );
    const missingProducts = products.filter(
      (product) => !existingSkus.has(product.sku),
    );

    if (missingProducts.length > 0) {
      await queryInterface.bulkInsert('products', missingProducts);
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('products', {
      sku: products.map((product) => product.sku),
    });
  },
};
