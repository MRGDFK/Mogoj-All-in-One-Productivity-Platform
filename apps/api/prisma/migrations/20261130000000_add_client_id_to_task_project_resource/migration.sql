-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "clientId" TEXT;
-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "clientId" TEXT;
-- AlterTable
ALTER TABLE "resources" ADD COLUMN     "clientId" TEXT;
-- CreateIndex
CREATE UNIQUE INDEX "projects_userId_clientId_key" ON "projects"("userId", "clientId");
-- CreateIndex
CREATE UNIQUE INDEX "tasks_userId_clientId_key" ON "tasks"("userId", "clientId");
-- CreateIndex
CREATE UNIQUE INDEX "resources_userId_clientId_key" ON "resources"("userId", "clientId");
