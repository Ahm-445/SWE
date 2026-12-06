// Matches Edugate instructor names to doctors rated on the Evaluation page.
const { Target, Review } = require("../models/Evaluation");
const { normalizeName, namesMatch } = require("./nameMatch");

async function loadDoctorScores() {
  const doctors = await Target.findAll({ where: { type: "doctor" }, include: [{ model: Review }] });
  return doctors
    .filter((doctor) => doctor.Reviews && doctor.Reviews.length)
    .map((doctor) => {
      const reviews = doctor.Reviews;
      const mean = (key) => reviews.reduce((sum, review) => sum + Number(review[key] || 0), 0) / reviews.length;
      const score = ((mean("explanation") + mean("dealing") + mean("grading") + mean("attendance")) / 4) * 20;
      return { id: doctor.id, name: doctor.name, score: Math.round(score * 10) / 10, count: reviews.length };
    });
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
