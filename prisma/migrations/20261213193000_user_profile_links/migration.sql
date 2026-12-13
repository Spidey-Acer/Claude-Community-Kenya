-- user_profile_links
--
-- Hand-authored, same idiom as 20261212120000_user_password_changed_at: no
-- database was touched by the session that wrote it.
--
-- Adds optional profile links on users: LinkedIn, GitHub, and a website.
-- Nullable, no default, no backfill. Adding nullable columns with no default
-- is a metadata-only change in PostgreSQL; no row is rewritten.
--
-- Apply BEFORE merging the PR that reads these columns. First run
-- `npx prisma migrate diff --from-config-datasource --to-schema
-- prisma/schema.prisma --script` against the target and confirm it prints
-- only the ALTER TABLE below, then `npx prisma migrate deploy`.

-- AlterTable
ALTER TABLE "users" ADD COLUMN "linkedIn" TEXT,
ADD COLUMN "github" TEXT,
ADD COLUMN "website" TEXT;
