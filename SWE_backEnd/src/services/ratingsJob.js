// Runs the unimake ratings import in the background, one run at a time,
// and records every run so the weekly check knows when the last one finished.
const SyncRun = require("../models/SyncRun");
const { syncRatings } = require("./unimakeSync");

const JOB = "unimake-ratings";
const job = { running: false, startedAt: null, finishedAt: null, log: [], error: null, result: null };

async function runRatingsSync() {
  if (job.running) return false;
  Object.assign(job, { running: true, startedAt: new Date(), finishedAt: null, log: [], error: null, result: null });
  const run = await SyncRun.create({ job: JOB, startedAt: job.startedAt }).catch(() => null);
  const log = (line) => {
    job.log.push(line);
    if (job.log.length > 200) job.log.shift();
    console.log(`[ratings] ${line}`);
  };
  try {
    job.result = await syncRatings({ log });
    await run?.update({ finishedAt: new Date(), ok: true, summary: job.result });
  } catch (error) {
    job.error = error.message;
    log(`failed: ${error.message}`);
    await run?.update({ finishedAt: new Date(), ok: false, error: error.message }).catch(() => {});
  } finally {
    job.running = false;
    job.finishedAt = new Date();
  }
  return true;
}

async function lastRuns(limit = 5) {
  return SyncRun.findAll({ where: { job: JOB }, order: [["startedAt", "DESC"]], limit });
}

/** Starts a run when the last successful one is older than `days`. */
async function runRatingsSyncIfDue(days) {
  if (job.running) return false;
  const last = await SyncRun.findOne({ where: { job: JOB, ok: true }, order: [["finishedAt", "DESC"]] });
  const due = !last || Date.now() - new Date(last.finishedAt).getTime() >= days * 24 * 3600 * 1000;
  if (!due) return false;
  runRatingsSync();
  return true;
}

module.exports = { job, runRatingsSync, runRatingsSyncIfDue, lastRuns, JOB };
