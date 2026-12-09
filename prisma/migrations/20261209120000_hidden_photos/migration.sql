-- hidden_photos
--
-- Hand-authored, same idiom as 20261124120000_event_guests: no database was
-- touched by the session that wrote it. The SQL below was generated with
--   npx prisma migrate diff --from-schema <schema before> \
--     --to-schema prisma/schema.prisma --script
-- and pasted verbatim. Nothing was run against any database.
--
-- Creates `hidden_photos`: the static site photos (paths under
-- /public/images/community) that an admin has taken off every public page
-- from /admin/photos/hidden. It holds the photo path and when it was hidden,
-- nothing else: no name, email or reason. Who hid it is in the audit log.
--
-- New, empty table only. No existing table or row is touched.
--
-- Apply BEFORE merging the PR that adds it, because the public pages read
-- this table. First run `npx prisma migrate diff --from-config-datasource
-- --to-schema prisma/schema.prisma --script` against the target and confirm
-- it prints only the CREATE TABLE below, then `npx prisma migrate deploy`.

-- CreateTable
CREATE TABLE "hidden_photos" (
    "src" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hidden_photos_pkey" PRIMARY KEY ("src")
);
