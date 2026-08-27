-- One-time backfill: recompute upvoteCount for every SHOWCASE submission from
-- its actual reaction rows.
--
-- Showcase posts have no separate upvote path — src/app/api/showcase/[slug]/react/route.ts
-- keeps community_submissions.upvoteCount in sync with the live reaction total
-- on every react/unreact call. This script exists only to repair rows that
-- drifted before that invariant held (e.g. reactions inserted directly, or a
-- deploy that shipped the reaction route without this recompute). It is safe
-- to re-run: it always recomputes from showcase_reactions, so running it twice
-- in a row is a no-op the second time.
--
-- Run against prod via the scripts/prod-migrate.sh tunnel convention:
--   ssh -f -N -L 15433:127.0.0.1:5433 root@173.249.39.147
--   PGPASSWORD=<cck_migrator password> psql -h 127.0.0.1 -p 15433 -U cck_migrator -d cck \
--     -v ON_ERROR_STOP=1 -f scripts/backfill-showcase-upvotes.sql
--
-- (See scripts/prod-migrate.sh for how the cck_migrator role and its
-- password are provisioned — this script does not create the role itself.)

UPDATE community_submissions AS s
SET "upvoteCount" = COALESCE(
  (SELECT COUNT(*)::int FROM showcase_reactions r WHERE r."submissionId" = s.id),
  0
)
WHERE s.type = 'SHOWCASE';
