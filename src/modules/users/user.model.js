const { DataTypes, Model } = require("sequelize");
const { sequelize } = require("../../database/sequelize");

class User extends Model {}

User.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    email: {
      type: DataTypes.STRING(191),
      allowNull: false,
      unique: true,
    },
    passwordHash: {
      type: DataTypes.STRING(191),
      allowNull: false,
      field: "password_hash",
    },
    role: {
      type: DataTypes.ENUM("customer", "admin"),
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "User",
    tableName: "users",
    timestamps: true,
    underscored: true,
  },
);

module.exports = { User };
