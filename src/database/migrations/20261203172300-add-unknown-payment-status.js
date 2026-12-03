"use strict";

const paymentStatuses = [
  "processing",
  "pending",
  "approved",
  "declined",
  "failed",
  "unknown",
];

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn("payments", "status", {
      type: Sequelize.ENUM(...paymentStatuses),
      allowNull: false,
      defaultValue: "processing",
    });
  },

  async down(queryInterface, Sequelize) {
    const [rows] = await queryInterface.sequelize.query(
      "SELECT COUNT(*) AS count FROM payments WHERE status = 'unknown'",
    );

    if (Number(rows[0].count) > 0) {
      throw new Error(
        "Cannot remove unknown status while payments use that status",
      );
    }

    await queryInterface.changeColumn("payments", "status", {
      type: Sequelize.ENUM(
        "processing",
        "pending",
        "approved",
        "declined",
        "failed",
      ),
      allowNull: false,
      defaultValue: "processing",
    });
  },
};
