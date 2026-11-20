-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Role" ADD VALUE 'NURSE';
ALTER TYPE "Role" ADD VALUE 'CHW';
ALTER TYPE "Role" ADD VALUE 'RECEPTIONIST';
ALTER TYPE "Role" ADD VALUE 'PHARMACIST';
ALTER TYPE "Role" ADD VALUE 'LAB_SCIENTIST';
ALTER TYPE "Role" ADD VALUE 'BILLING_OFFICER';
ALTER TYPE "Role" ADD VALUE 'FACILITY_ADMIN';
ALTER TYPE "Role" ADD VALUE 'CLAIMS_OFFICER';
ALTER TYPE "Role" ADD VALUE 'MODERATOR';
ALTER TYPE "Role" ADD VALUE 'COMPLIANCE_OFFICER';
ALTER TYPE "Role" ADD VALUE 'SUPER_ADMIN';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "facility" TEXT,
ADD COLUMN     "healthId" TEXT,
ADD COLUMN     "license" TEXT,
ADD COLUMN     "payer" TEXT,
ADD COLUMN     "specialty" TEXT,
ADD COLUMN     "status" "AccountStatus" NOT NULL DEFAULT 'ACTIVE';

-- CreateTable
CREATE TABLE "WebRecord" (
    "collection" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WebRecord_pkey" PRIMARY KEY ("collection","id")
);

-- CreateIndex
CREATE INDEX "WebRecord_collection_createdAt_idx" ON "WebRecord"("collection", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_healthId_key" ON "User"("healthId");

