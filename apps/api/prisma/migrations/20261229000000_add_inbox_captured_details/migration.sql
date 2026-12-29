-- Additive and nullable: safe while the previous API version is still live.
ALTER TABLE "inbox_items"
  ADD COLUMN "areaId" TEXT,
  ADD COLUMN "projectId" TEXT,
  ADD COLUMN "priority" "Priority",
  ADD COLUMN "dueDate" TIMESTAMP(3),
  ADD COLUMN "remindAt" TIMESTAMP(3),
  ADD COLUMN "recurrence" JSONB;

CREATE INDEX "inbox_items_areaId_idx" ON "inbox_items"("areaId");
CREATE INDEX "inbox_items_projectId_idx" ON "inbox_items"("projectId");

ALTER TABLE "inbox_items" ADD CONSTRAINT "inbox_items_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "inbox_items" ADD CONSTRAINT "inbox_items_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
