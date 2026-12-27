-- AlterTable: the old default was never shown to anyone
ALTER TABLE "Business" ALTER COLUMN "themeColor" SET DEFAULT '#0b6b57';
UPDATE "Business" SET "themeColor" = '#0b6b57' WHERE "themeColor" = '#111827';

-- AlterTable
ALTER TABLE "Queue" ADD COLUMN "displayKeyHash" TEXT;

-- AlterTable
ALTER TABLE "Ticket" ADD COLUMN "platform" TEXT;

-- CreateTable
CREATE TABLE "Feedback" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "rating" INTEGER,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Feedback_ticketId_key" ON "Feedback"("ticketId");

-- CreateIndex
CREATE UNIQUE INDEX "Queue_displayKeyHash_key" ON "Queue"("displayKeyHash");

-- AddForeignKey
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "Ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;
