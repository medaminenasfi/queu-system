-- CreateEnum
CREATE TYPE "QueueState" AS ENUM ('OPEN', 'PAUSED', 'CLOSED');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('WAITING', 'CALLED', 'SERVING', 'SERVED', 'NO_SHOW', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "TicketSource" AS ENUM ('QR', 'NFC', 'STAFF', 'REMOTE');

-- CreateTable
CREATE TABLE "Queue" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "state" "QueueState" NOT NULL DEFAULT 'CLOSED',
    "openedAt" TIMESTAMP(3),
    "prefix" TEXT NOT NULL DEFAULT '',
    "maxSize" INTEGER,
    "phoneRequired" BOOLEAN NOT NULL DEFAULT false,
    "question" JSONB,
    "waitingMessage" JSONB,
    "noShowAfterMin" INTEGER NOT NULL DEFAULT 3,
    "autoCallNext" BOOLEAN NOT NULL DEFAULT true,
    "autoClose" BOOLEAN NOT NULL DEFAULT false,
    "dailyCounter" INTEGER NOT NULL DEFAULT 0,
    "counterDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Queue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Service" (
    "id" TEXT NOT NULL,
    "queueId" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "avgMinutes" INTEGER NOT NULL DEFAULT 15,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Service_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Counter" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "memberId" TEXT,
    "label" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Counter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ticket" (
    "id" TEXT NOT NULL,
    "queueId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "counterId" TEXT,
    "preferredCounterId" TEXT,
    "handledById" TEXT,
    "serviceDate" DATE NOT NULL,
    "number" INTEGER NOT NULL,
    "displayCode" TEXT NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'WAITING',
    "source" "TicketSource" NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "sortKey" DECIMAL(30,10) NOT NULL,
    "customerName" TEXT,
    "phone" TEXT,
    "deviceId" TEXT,
    "answer" TEXT,
    "note" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'fr',
    "publicToken" TEXT NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "almostNotifiedAt" TIMESTAMP(3),
    "calledAt" TIMESTAMP(3),
    "comingAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "anonymizedAt" TIMESTAMP(3),

    CONSTRAINT "Ticket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_CounterToQueue" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_CounterToQueue_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "Queue_businessId_idx" ON "Queue"("businessId");

-- CreateIndex
CREATE INDEX "Service_queueId_idx" ON "Service"("queueId");

-- CreateIndex
CREATE INDEX "Counter_businessId_idx" ON "Counter"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "Ticket_publicToken_key" ON "Ticket"("publicToken");

-- CreateIndex
CREATE INDEX "Ticket_queueId_status_priority_sortKey_idx" ON "Ticket"("queueId", "status", "priority", "sortKey");

-- CreateIndex
CREATE INDEX "Ticket_status_serviceDate_idx" ON "Ticket"("status", "serviceDate");

-- CreateIndex
CREATE INDEX "Ticket_counterId_status_idx" ON "Ticket"("counterId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Ticket_queueId_serviceDate_number_key" ON "Ticket"("queueId", "serviceDate", "number");

-- CreateIndex
CREATE INDEX "_CounterToQueue_B_index" ON "_CounterToQueue"("B");

-- AddForeignKey
ALTER TABLE "Queue" ADD CONSTRAINT "Queue_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Service" ADD CONSTRAINT "Service_queueId_fkey" FOREIGN KEY ("queueId") REFERENCES "Queue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Counter" ADD CONSTRAINT "Counter_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Counter" ADD CONSTRAINT "Counter_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_queueId_fkey" FOREIGN KEY ("queueId") REFERENCES "Queue"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_counterId_fkey" FOREIGN KEY ("counterId") REFERENCES "Counter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_preferredCounterId_fkey" FOREIGN KEY ("preferredCounterId") REFERENCES "Counter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_handledById_fkey" FOREIGN KEY ("handledById") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CounterToQueue" ADD CONSTRAINT "_CounterToQueue_A_fkey" FOREIGN KEY ("A") REFERENCES "Counter"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CounterToQueue" ADD CONSTRAINT "_CounterToQueue_B_fkey" FOREIGN KEY ("B") REFERENCES "Queue"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Last safety net under the row locks (Prisma can't express partial indexes)
CREATE UNIQUE INDEX "Ticket_active_device_key" ON "Ticket"("queueId", "deviceId")
  WHERE "status" IN ('WAITING', 'CALLED', 'SERVING');
CREATE UNIQUE INDEX "Ticket_active_phone_key" ON "Ticket"("queueId", "phone")
  WHERE "status" IN ('WAITING', 'CALLED', 'SERVING');
CREATE UNIQUE INDEX "Ticket_one_per_counter_key" ON "Ticket"("counterId")
  WHERE "status" IN ('CALLED', 'SERVING');
