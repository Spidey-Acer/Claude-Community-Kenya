-- To roll back, revert the code and leave the table where it is: this migration only adds, so older code runs beside it unharmed.
--
-- job_runs: one row per run of a scheduled job (src/lib/ops/job-run.ts).
--
-- Generated with
--   npx prisma migrate diff --from-schema <origin/main prisma/schema.prisma> \
--     --to-schema prisma/schema.prisma --script
-- New table and index only; nothing that already exists is changed.
--
-- Apply to production BEFORE merging the code that reads it. Dry run
-- `prod-migrate.sh` first and confirm it lists only this migration.

-- CreateTable
CREATE TABLE "job_runs" (
    "id" TEXT NOT NULL,
    "job" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "outcome" TEXT,
    "counts" JSONB,
    "errorClass" TEXT,
    "errorMessage" VARCHAR(200),

    CONSTRAINT "job_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "job_runs_job_startedAt_idx" ON "job_runs"("job", "startedAt");

