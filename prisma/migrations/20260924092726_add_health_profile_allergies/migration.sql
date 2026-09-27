-- AlterTable
ALTER TABLE "HealthProfile" ADD COLUMN     "allergies" TEXT[] DEFAULT ARRAY[]::TEXT[];
