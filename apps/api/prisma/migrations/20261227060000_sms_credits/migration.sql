-- AlterTable
ALTER TABLE "Queue" ADD COLUMN "smsAlmost" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "smsCalled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "CreditEntry" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "balance" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "ticketId" TEXT,
    "amountTnd" DECIMAL(10,3),
    "note" TEXT,
    "byUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreditEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CreditEntry_businessId_createdAt_idx" ON "CreditEntry"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "Ticket_serviceId_finishedAt_idx" ON "Ticket"("serviceId", "finishedAt");

-- AddForeignKey
ALTER TABLE "CreditEntry" ADD CONSTRAINT "CreditEntry_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Not expressible in Prisma: a last safety net behind the code
ALTER TABLE "Business" ADD CONSTRAINT "Business_smsCredits_check" CHECK ("smsCredits" >= 0);
