const { DataTypes, Model } = require("sequelize");
const { sequelize } = require("../../database/sequelize");

class PaymentStatusEvent extends Model {}

PaymentStatusEvent.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    paymentId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "payment_id",
    },
    actorUserId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: "actor_user_id",
    },
    fromStatus: {
      type: DataTypes.STRING(32),
      allowNull: false,
      field: "from_status",
    },
    toStatus: {
      type: DataTypes.STRING(32),
      allowNull: false,
      field: "to_status",
    },
    source: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
    reason: {
      type: DataTypes.STRING(500),
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "PaymentStatusEvent",
    tableName: "payment_status_events",
    timestamps: true,
    updatedAt: false,
    underscored: true,
  },
);

module.exports = { PaymentStatusEvent };
