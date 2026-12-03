const { DataTypes, Model } = require("sequelize");
const { sequelize } = require("../../database/sequelize");
const { Order } = require("../orders/order.model");

const PAYMENT_STATUSES = [
  "processing",
  "pending",
  "approved",
  "declined",
  "failed",
  "unknown",
];

class Payment extends Model {}

Payment.init(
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
    provider: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: "juntos_se_faz",
    },
    providerPaymentId: {
      type: DataTypes.STRING(191),
      allowNull: true,
      unique: true,
      field: "provider_payment_id",
    },
    method: {
      type: DataTypes.ENUM("pix"),
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM(...PAYMENT_STATUSES),
      allowNull: false,
      defaultValue: "processing",
    },
    amountCents: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      field: "amount_cents",
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
    },
    pixCode: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "pix_code",
    },
    providerEnvironment: {
      type: DataTypes.STRING(32),
      allowNull: true,
      field: "provider_environment",
    },
    providerSimulated: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: "provider_simulated",
    },
    failureCode: {
      type: DataTypes.STRING(64),
      allowNull: true,
      field: "failure_code",
    },
  },
  {
    sequelize,
    modelName: "Payment",
    tableName: "payments",
    timestamps: true,
    underscored: true,
  },
);

Order.hasMany(Payment, { foreignKey: "orderId", as: "payments" });
Payment.belongsTo(Order, { foreignKey: "orderId", as: "order" });

module.exports = { Payment, PAYMENT_STATUSES };
