// Downloads the latest sections from Edugate and stores them in the database.
// Usage: node src/scripts/syncSections.js [--out sections.json] [--no-db] [--gender male|female] [--debug]
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const fs = require("fs");
const { courses } = require("../data/curriculum");
const { syncFromEdugate } = require("../services/edugateSync");

const args = process.argv.slice(2);
const option = (name) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
};

(async () => {
  const started = Date.now();
  const genders = option("--gender") ? [option("--gender")] : ["male", "female"];
  const snapshots = await syncFromEdugate({ catalog: courses, genders, debug: args.includes("--debug"), log: (line) => console.log(line) });

  for (const s of snapshots) {
    console.log(`${s.gender}: ${s.courses.length} courses, ${s.stats.sections} sections, ${s.stats.failed} failed (${s.term})`);
    if (s.notOffered.length) console.log(`  not offered: ${s.notOffered.join("، ")}`);
  }

  const out = option("--out");
  if (out) {
    fs.writeFileSync(path.resolve(out), JSON.stringify(snapshots));
    console.log(`Saved ${path.resolve(out)}`);
  }

  if (!args.includes("--no-db")) {
    const { sequelize } = require("../config/db");
    const SectionSnapshot = require("../models/SectionSnapshot");
    await sequelize.sync();
    for (const s of snapshots) {
      await SectionSnapshot.upsert({ gender: s.gender, term: s.term, syncedAt: s.syncedAt, data: s });
    }
    console.log("Saved to the database.");
  }
  console.log(`Finished in ${Math.round((Date.now() - started) / 1000)}s`);
  process.exit(0);
})().catch((error) => {
  console.error("Sync failed:", error.message);
  process.exit(1);
});
