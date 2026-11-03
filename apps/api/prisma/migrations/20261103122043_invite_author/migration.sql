/*
  Warnings:

  - Added the required column `createdBy` to the `Invite` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Invite" ADD COLUMN     "createdBy" UUID NOT NULL,
ADD COLUMN     "usedBy" UUID;
