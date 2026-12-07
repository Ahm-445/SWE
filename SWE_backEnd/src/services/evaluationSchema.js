// Brings an existing database up to date for the Evaluation page.
// sequelize.sync() creates missing tables but never changes existing ones,
// so the columns added for the unimake import are added here. Every statement is safe to run again.
const { sequelize } = require("../config/db");
require("../models/Evaluation");
require("../models/SyncRun");
require("../models/ExternalLink");

const STATEMENTS = [
  `ALTER TABLE "Targets" ADD COLUMN IF NOT EXISTS "code" VARCHAR(255)`,
  `ALTER TABLE "Targets" ADD COLUMN IF NOT EXISTS "source" VARCHAR(255)`,
  `ALTER TABLE "Targets" ADD COLUMN IF NOT EXISTS "externalId" VARCHAR(255)`,
  `ALTER TABLE "Targets" ADD COLUMN IF NOT EXISTS "externalStats" JSONB`,
  `ALTER TABLE "Targets" ADD COLUMN IF NOT EXISTS "externalSyncedAt" TIMESTAMP WITH TIME ZONE`,

  `ALTER TABLE "Reviews" ADD COLUMN IF NOT EXISTS "difficulty" VARCHAR(255)`,
  `ALTER TABLE "Reviews" ADD COLUMN IF NOT EXISTS "instructor" VARCHAR(255)`,
  `ALTER TABLE "Reviews" ADD COLUMN IF NOT EXISTS "source" VARCHAR(255)`,
  `ALTER TABLE "Reviews" ADD COLUMN IF NOT EXISTS "externalId" VARCHAR(255)`,
  `ALTER TABLE "Reviews" ADD COLUMN IF NOT EXISTS "postedAt" TIMESTAMP WITH TIME ZONE`,
  `ALTER TABLE "Reviews" ADD COLUMN IF NOT EXISTS "likes" INTEGER DEFAULT 0`,
  `ALTER TABLE "Reviews" ADD COLUMN IF NOT EXISTS "dislikes" INTEGER DEFAULT 0`,
  `ALTER TABLE "Reviews" ADD COLUMN IF NOT EXISTS "hidden" BOOLEAN NOT NULL DEFAULT false`,
  `ALTER TABLE "Reviews" ADD COLUMN IF NOT EXISTS "hiddenReason" VARCHAR(255)`,
  `ALTER TABLE "Reviews" ADD COLUMN IF NOT EXISTS "hiddenAt" TIMESTAMP WITH TIME ZONE`,

  // Imported course reviews have no 1-5 criteria, and unimake comments can be longer than 500 characters.
  `ALTER TABLE "Reviews" ALTER COLUMN "explanation" DROP NOT NULL`,
  `ALTER TABLE "Reviews" ALTER COLUMN "dealing" DROP NOT NULL`,
  `ALTER TABLE "Reviews" ALTER COLUMN "grading" DROP NOT NULL`,
  `ALTER TABLE "Reviews" ALTER COLUMN "attendance" DROP NOT NULL`,
  `ALTER TABLE "Reviews" ALTER COLUMN "comment" TYPE TEXT`,

  `CREATE UNIQUE INDEX IF NOT EXISTS "targets_source_type_external_id" ON "Targets" ("source", "type", "externalId") WHERE "externalId" IS NOT NULL`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "reviews_source_external_id" ON "Reviews" ("source", "externalId") WHERE "externalId" IS NOT NULL`,
  `CREATE INDEX IF NOT EXISTS "reviews_target_id" ON "Reviews" ("targetId")`,
];

async function ensureEvaluationSchema() {
  for (const statement of STATEMENTS) await sequelize.query(statement);
}

module.exports = { ensureEvaluationSchema };
