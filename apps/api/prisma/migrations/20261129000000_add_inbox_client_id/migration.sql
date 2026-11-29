-- AlterTable
ALTER TABLE "inbox_items" ADD COLUMN     "clientId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "inbox_items_userId_clientId_key" ON "inbox_items"("userId", "clientId");
