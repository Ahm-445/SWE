const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

// One run of a background import (e.g. the weekly unimake ratings sync).
const SyncRun = sequelize.define("SyncRun", {
  job: { type: DataTypes.STRING, allowNull: false },
  startedAt: { type: DataTypes.DATE, allowNull: false },
  finishedAt: { type: DataTypes.DATE },
  ok: { type: DataTypes.BOOLEAN, defaultValue: false },
  summary: { type: DataTypes.JSONB },
  error: { type: DataTypes.TEXT },
});

module.exports = SyncRun;
