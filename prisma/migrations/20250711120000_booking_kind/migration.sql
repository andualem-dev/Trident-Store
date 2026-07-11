-- CreateEnum
CREATE TYPE "BookingKind" AS ENUM ('booking', 'rental');

-- AlterTable
ALTER TABLE "bookings" ADD COLUMN "kind" "BookingKind" NOT NULL DEFAULT 'booking';

-- Existing checked-out / returned records were walk-in or picked-up rentals
UPDATE "bookings"
SET "kind" = 'rental'
WHERE "status" IN ('checked_out', 'overdue', 'returned');

CREATE INDEX "bookings_kind_idx" ON "bookings"("kind");
