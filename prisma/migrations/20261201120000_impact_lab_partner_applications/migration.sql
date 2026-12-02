-- impact_lab_partner_applications
--
-- Hand-authored, same idiom as 20261124120000_event_guests: no database was
-- touched by the session that wrote it. The SQL below was generated with
--   npx prisma migrate diff --from-schema <schema before> \
--     --to-schema prisma/schema.prisma --script
-- and pasted verbatim. Nothing was run against any database.
--
-- Creates `impact_lab_partner_applications`: organisations bringing a problem
-- for an upcoming Impact Lab, reviewed in /admin/partners. Staff-only data.
--
-- New enums and a new table only. No existing data is touched.
--
-- MUST be applied before the feature works: the Vercel build does not run
-- `prisma migrate deploy`. Apply over the migrator tunnel, then confirm
-- `npx prisma migrate diff --from-config-datasource --to-schema
-- prisma/schema.prisma --script` reports no further changes.
-- CreateEnum
CREATE TYPE "PartnerOrgType" AS ENUM ('NONPROFIT', 'HOSPITAL', 'LOCAL_GOVERNMENT');

-- CreateEnum
CREATE TYPE "PartnerApplicationStatus" AS ENUM ('NEW', 'SHORTLISTED', 'LOCKED', 'DECLINED');

-- CreateTable
CREATE TABLE "impact_lab_partner_applications" (
    "id" TEXT NOT NULL,
    "orgName" TEXT NOT NULL,
    "orgType" "PartnerOrgType" NOT NULL,
    "contactName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "problemTitle" TEXT NOT NULL,
    "problem" TEXT NOT NULL,
    "affected" TEXT NOT NULL,
    "dataAvailable" TEXT NOT NULL,
    "preferredCity" TEXT NOT NULL,
    "status" "PartnerApplicationStatus" NOT NULL DEFAULT 'NEW',
    "adminNotes" TEXT,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "impact_lab_partner_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "impact_lab_partner_applications_status_createdAt_idx" ON "impact_lab_partner_applications"("status", "createdAt");

