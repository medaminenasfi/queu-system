-- Branches: every existing business gets one, and its queues move there
CREATE TABLE "Branch" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "address" TEXT,
  "openingHours" JSONB,
  "latitude" DOUBLE PRECISION,
  "longitude" DOUBLE PRECISION,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Branch_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Branch_businessId_idx" ON "Branch"("businessId");
ALTER TABLE "Branch" ADD CONSTRAINT "Branch_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "Branch" ("id", "businessId", "name", "createdAt")
SELECT 'b' || replace(gen_random_uuid()::text, '-', ''), "id", "name", "createdAt" FROM "Business";

ALTER TABLE "Queue" ADD COLUMN "branchId" TEXT;
UPDATE "Queue" q SET "branchId" = b."id" FROM "Branch" b WHERE b."businessId" = q."businessId";
ALTER TABLE "Queue" ALTER COLUMN "branchId" SET NOT NULL;
CREATE INDEX "Queue_branchId_idx" ON "Queue"("branchId");
ALTER TABLE "Queue" ADD CONSTRAINT "Queue_branchId_fkey"
  FOREIGN KEY ("branchId") REFERENCES "Branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Joining online, location check, WhatsApp, voice
ALTER TABLE "Queue"
  ADD COLUMN "useWhatsapp" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "allowRemote" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "checkInMin" INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN "maxDistance" INTEGER,
  ADD COLUMN "voices" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Ticket" ADD COLUMN "checkedInAt" TIMESTAMP(3);
ALTER TABLE "Business" ADD COLUMN "hideBranding" BOOLEAN NOT NULL DEFAULT false;

-- Pictures for the TV
CREATE TABLE "Slide" (
  "id" TEXT NOT NULL,
  "businessId" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Slide_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Slide_businessId_idx" ON "Slide"("businessId");
ALTER TABLE "Slide" ADD CONSTRAINT "Slide_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
