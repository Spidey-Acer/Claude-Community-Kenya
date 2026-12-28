-- To roll back, revert the code and leave the columns where they are: this migration only adds nullable columns, so older code runs beside them unharmed.
--
-- users.emailConfirmedAt: proof that the address received a link and it was used.
--   Deliberately not backfilled from emailVerified, which was set without proof
--   while verification was off.
-- impact_lab_match_runs.submissionsOpenAt: when entries open. Null = open.
-- impact_lab_participants.entryKey: used by the guest entry form.
--
-- Written by hand. Apply to production BEFORE merging the code that reads it.
-- Dry run `prod-migrate.sh` first and confirm it lists only this migration.

-- Give up rather than hold every later query behind a table lock.
SET lock_timeout = '3s';

-- AlterTable
ALTER TABLE "users" ADD COLUMN "emailConfirmedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "impact_lab_match_runs" ADD COLUMN "submissionsOpenAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "impact_lab_participants" ADD COLUMN "entryKey" TEXT;
