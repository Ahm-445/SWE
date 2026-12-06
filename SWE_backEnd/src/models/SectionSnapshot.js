const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

// Latest Edugate sections for one campus, replaced as a whole on every sync.
const SectionSnapshot = sequelize.define("SectionSnapshot", {
  gender: {
    type: DataTypes.ENUM("male", "female"),
    allowNull: false,
    unique: true,
  },
  term: {
    type: DataTypes.STRING,
  },
  syncedAt: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  data: {
    type: DataTypes.JSONB,
    allowNull: false,
  },
});

module.exports = SectionSnapshot;
