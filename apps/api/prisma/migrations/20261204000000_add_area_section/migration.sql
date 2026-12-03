-- AlterTable: additive and nullable, so code that is already live keeps working; existing areas stay unsectioned.
ALTER TABLE "areas" ADD COLUMN "section" TEXT;
