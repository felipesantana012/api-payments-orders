"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("payments", {
      id: {
        type: Sequelize.STRING(36),
        allowNull: false,
        primaryKey: true,
      },
      order_id: {
        type: Sequelize.STRING(36),
        allowNull: false,
        references: {
          model: "orders",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      provider: {
        type: Sequelize.STRING(32),
        allowNull: false,
        defaultValue: "juntos_se_faz",
      },
      provider_payment_id: {
        type: Sequelize.STRING(191),
        allowNull: true,
        unique: true,
      },
      method: {
        type: Sequelize.ENUM("pix"),
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM(
          "processing",
          "pending",
          "approved",
          "declined",
          "failed",
        ),
        allowNull: false,
        defaultValue: "processing",
      },
      amount_cents: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
      },
      currency: {
        type: Sequelize.STRING(3),
        allowNull: false,
      },
      pix_code: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      provider_environment: {
        type: Sequelize.STRING(32),
        allowNull: true,
      },
      provider_simulated: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      failure_code: {
        type: Sequelize.STRING(64),
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE(3),
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)"),
      },
      updated_at: {
        type: Sequelize.DATE(3),
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)"),
      },
    });

    await queryInterface.addIndex("payments", ["order_id", "status"]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable("payments");
  },
};
