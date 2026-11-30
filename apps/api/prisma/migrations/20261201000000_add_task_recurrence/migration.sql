-- Additive and nullable: safe with the currently live code.
ALTER TABLE "tasks" ADD COLUMN "recurrence" JSONB;
