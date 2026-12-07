// Matches Edugate instructor names to doctors rated on the Evaluation page.
const { Target, Review } = require("../models/Evaluation");
const { normalizeName, namesMatch } = require("./nameMatch");
const { summarizeTarget } = require("./evaluationStats");

async function loadDoctorScores() {
  const doctors = await Target.findAll({ where: { type: "doctor" }, include: [{ model: Review }] });
  return doctors
    .map((doctor) => {
      const stats = summarizeTarget(doctor, doctor.Reviews || []);
      return { id: doctor.id, name: doctor.name, score: stats.averages.final, count: stats.totalRatings };
    })
    .filter((doctor) => doctor.score !== null && doctor.count > 0);
}

// { "<edugate name>": { id, name, score, count } } for every instructor in the snapshot.
async function ratingsForInstructors(instructors) {
  const scores = await loadDoctorScores();
  const result = {};
  for (const instructor of instructors) {
    const match = scores.find((doctor) => namesMatch(instructor, doctor.name));
    if (match) result[instructor] = match;
  }
  return result;
}

module.exports = { normalizeName, namesMatch, ratingsForInstructors };
