const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

// One row per student who has edited their study plan. No row means the default plan.
const UserPlan = sequelize.define("UserPlan", {
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
  },
  levels: {
    type: DataTypes.JSONB,
    allowNull: false,
  },
});

module.exports = UserPlan;
