/*
  Warnings:

  - Added the required column `familyId` to the `CustodyChange` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "CustodyChange_childId_status_idx";

-- AlterTable
ALTER TABLE "CustodyChange" ADD COLUMN     "familyId" UUID NOT NULL;

-- CreateIndex
CREATE INDEX "CustodyChange_familyId_createdAt_idx" ON "CustodyChange"("familyId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "CustodyChange" ADD CONSTRAINT "CustodyChange_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "Family"("id") ON DELETE CASCADE ON UPDATE CASCADE;
