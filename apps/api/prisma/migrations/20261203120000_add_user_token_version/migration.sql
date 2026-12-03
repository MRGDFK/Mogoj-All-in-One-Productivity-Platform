-- AlterTable: additive and defaulted, so code that is already live keeps working (expand step).
ALTER TABLE "users" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;
