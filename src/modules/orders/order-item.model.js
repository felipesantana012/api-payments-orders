const { DataTypes, Model } = require("sequelize");
const { sequelize } = require("../../database/sequelize");

class OrderItem extends Model {}

OrderItem.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    orderId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "order_id",
    },
    productId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "product_id",
    },
    sku: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
    productName: {
      type: DataTypes.STRING(191),
      allowNull: false,
      field: "product_name",
    },
    quantity: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    unitPriceCents: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      field: "unit_price_cents",
    },
    lineTotalCents: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      field: "line_total_cents",
    },
  },
  {
    sequelize,
    modelName: "OrderItem",
    tableName: "order_items",
    timestamps: true,
    underscored: true,
  },
);

module.exports = { OrderItem };
