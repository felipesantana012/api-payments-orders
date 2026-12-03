"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("payment_status_events", {
      id: {
        type: Sequelize.STRING(36),
        allowNull: false,
        primaryKey: true,
      },
      payment_id: {
        type: Sequelize.STRING(36),
        allowNull: false,
        references: {
          model: "payments",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      actor_user_id: {
        type: Sequelize.STRING(36),
        allowNull: false,
        references: {
          model: "users",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      from_status: {
        type: Sequelize.STRING(32),
        allowNull: false,
      },
      to_status: {
        type: Sequelize.STRING(32),
        allowNull: false,
      },
      source: {
        type: Sequelize.STRING(64),
        allowNull: false,
      },
      reason: {
        type: Sequelize.STRING(500),
        allowNull: false,
      },
      created_at: {
        type: Sequelize.DATE(3),
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP(3)"),
      },
    });

    await queryInterface.addIndex("payment_status_events", [
      "payment_id",
      "created_at",
    ]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable("payment_status_events");
  },
};
