// Imports lecturer and course ratings from unimake.xyz into the Evaluation page.
// Usage: node src/scripts/syncRatings.js [--only doctors|subjects]
// The server also runs this by itself once a week (RATINGS_SYNC_DAYS, default 7; 0 turns it off).
// Load SWE_backEnd/.env before the database config reads DATABASE_URL.
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const { sequelize, connectDB } = require("../config/db");
const { ensureEvaluationSchema } = require("../services/evaluationSchema");
const { syncRatings } = require("../services/unimakeSync");
const SyncRun = require("../models/SyncRun");
const { JOB } = require("../services/ratingsJob");

async function main() {
  const args = process.argv.slice(2);
  const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : undefined;
  const started = new Date();
  await connectDB();
  await sequelize.sync();
  await ensureEvaluationSchema();
  const run = await SyncRun.create({ job: JOB, startedAt: started });
  try {
    const counts = await syncRatings({ only, log: (line) => console.log(line) });
    await run.update({ finishedAt: new Date(), ok: !only, summary: counts });
    console.log(`Finished in ${Math.round((Date.now() - started) / 1000)}s`);
  } catch (error) {
    await run.update({ finishedAt: new Date(), ok: false, error: error.message });
    throw error;
  }
}

main()
  .then(() => sequelize.close())
  .catch(async (error) => {
    console.error("Sync failed:", error.message);
    await sequelize.close().catch(() => {});
    process.exit(1);
  });
