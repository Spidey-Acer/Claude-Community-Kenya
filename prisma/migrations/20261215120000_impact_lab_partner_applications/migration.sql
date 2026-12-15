-- impact_lab_partner_applications
--
-- Generated, not hand-written: the SQL below is the verbatim output of
--   npx prisma migrate diff --from-schema <origin/main prisma/schema.prisma> \
--     --to-schema prisma/schema.prisma --script
-- Tested on a throwaway local Postgres 16 (deploy from empty, empty diff
-- after, one form submission). No shared or production database was touched.
--
-- Creates `impact_lab_partner_applications`: organisations bringing a problem
-- for an Impact Lab through /impact-lab/partner, reviewed in /admin/partners.
-- Staff-only data. One new enum, one new table, two indexes; nothing that
-- already exists is changed.
--
-- Apply BEFORE merging the PR that reads it: the Vercel build does not run
-- `prisma migrate deploy`, and the form and admin pages fail without the
-- table. Dry run `prod-migrate.sh` first and confirm it lists only this
-- migration.

-- CreateEnum
CREATE TYPE "PartnerApplicationStatus" AS ENUM ('NEW', 'CONTACTED', 'ACCEPTED', 'DECLINED');

-- CreateTable
CREATE TABLE "impact_lab_partner_applications" (
    "id" TEXT NOT NULL,
    "orgName" VARCHAR(120) NOT NULL,
    "sector" VARCHAR(40) NOT NULL,
    "contactName" VARCHAR(100) NOT NULL,
    "role" VARCHAR(100) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "phone" VARCHAR(20),
    "problem" TEXT NOT NULL,
    "dataAvailable" TEXT NOT NULL,
    "availability" VARCHAR(40) NOT NULL,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "consentVersion" VARCHAR(20) NOT NULL,
    "status" "PartnerApplicationStatus" NOT NULL DEFAULT 'NEW',
    "statusChangedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "statusChangedBy" VARCHAR(100),
    "adminNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "impact_lab_partner_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "impact_lab_partner_applications_status_createdAt_idx" ON "impact_lab_partner_applications"("status", "createdAt");

-- CreateIndex
CREATE INDEX "impact_lab_partner_applications_email_createdAt_idx" ON "impact_lab_partner_applications"("email", "createdAt");
