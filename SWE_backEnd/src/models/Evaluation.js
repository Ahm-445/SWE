const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

// A doctor or a course on the Evaluation page.
// Targets imported from unimake keep its id in externalId and its overall numbers in externalStats.
// New columns are added to existing databases by services/evaluationSchema.js.
const Target = sequelize.define('Target', {
  name: { type: DataTypes.STRING, allowNull: false },
  type: { type: DataTypes.ENUM("doctor", "subject"), allowNull: false },
  department: { type: DataTypes.STRING, defaultValue: "هندسة البرمجيات" },
  viewsCount: { type: DataTypes.INTEGER, defaultValue: 0 },
  code: { type: DataTypes.STRING },                // course code for subjects, e.g. "عال ٢١٢"
  source: { type: DataTypes.STRING },              // "unimake" when linked to unimake.xyz
  externalId: { type: DataTypes.STRING },          // unimake doctor id, or "212 عال" for a course
  externalStats: { type: DataTypes.JSONB },        // unimake's overall numbers (count, averages, difficulty...)
  externalSyncedAt: { type: DataTypes.DATE },
})

const Review = sequelize.define('Review', {
  // 1-5 for each criterion. Imported course reviews have no criteria, so they may be empty.
  explanation: { type: DataTypes.FLOAT },
  dealing: { type: DataTypes.FLOAT },
  grading: { type: DataTypes.FLOAT },
  attendance: { type: DataTypes.FLOAT },
  tags: { type: DataTypes.JSON, defaultValue: [] }, // JSON يدعم المصفوفات في SQLite
  comment: { type: DataTypes.TEXT },
  subjectName: { type: DataTypes.STRING },
  grade: { type: DataTypes.STRING },
  difficulty: { type: DataTypes.STRING },          // course reviews: "سهل جداً" ... "صعب جداً"
  instructor: { type: DataTypes.STRING },          // course reviews: who taught it
  source: { type: DataTypes.STRING },              // "unimake" for imported reviews, empty for reviews written here
  externalId: { type: DataTypes.STRING },          // "d:<id>" / "s:<id>" on unimake
  postedAt: { type: DataTypes.DATE },              // when it was written (approximate for imported reviews)
  likes: { type: DataTypes.INTEGER, defaultValue: 0 },
  dislikes: { type: DataTypes.INTEGER, defaultValue: 0 },
  hidden: { type: DataTypes.BOOLEAN, defaultValue: false, allowNull: false },
  hiddenReason: { type: DataTypes.STRING },        // "admin", or "auto:<reasons>" from the review filter
  hiddenAt: { type: DataTypes.DATE },
});

Target.hasMany(Review, { foreignKey: 'targetId' });
Review.belongsTo(Target, { foreignKey: 'targetId' });
module.exports = { Target, Review };
