-- AlterTable: nullable, so code that is already live keeps working (expand step).
ALTER TABLE "users" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3);

-- Google only links or creates accounts for addresses it has verified.
UPDATE "users" SET "emailVerifiedAt" = CURRENT_TIMESTAMP
WHERE "id" IN (SELECT "userId" FROM "auth_accounts" WHERE "provider" = 'google');
