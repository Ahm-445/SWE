const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

// Remembers which unimake doctor a name resolved to (or that none matched),
// so the weekly sync doesn't search for the same names again.
const ExternalLink = sequelize.define("ExternalLink", {
  source: { type: DataTypes.STRING, allowNull: false },
  key: { type: DataTypes.STRING, allowNull: false },   // normalized name
  externalId: { type: DataTypes.STRING },              // empty when nothing matched
  externalName: { type: DataTypes.STRING },
  checkedAt: { type: DataTypes.DATE, allowNull: false },
}, {
  indexes: [{ unique: true, fields: ["source", "key"] }],
});

module.exports = ExternalLink;
