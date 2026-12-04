const { DataTypes, Model } = require("sequelize");
const { sequelize } = require("../../database/sequelize");
const { ORDER_STATUSES } = require("./order.constants");

class Order extends Model {}

Order.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "user_id",
    },
    status: {
      type: DataTypes.ENUM(...ORDER_STATUSES),
      allowNull: false,
      defaultValue: "pending_payment",
    },
    totalAmountCents: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      field: "total_amount_cents",
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: "BRL",
    },
  },
  {
    sequelize,
    modelName: "Order",
    tableName: "orders",
    timestamps: true,
    underscored: true,
  },
);

module.exports = { Order };
