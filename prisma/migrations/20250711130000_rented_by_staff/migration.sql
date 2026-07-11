-- Rename staff_id to rented_by_staff_id (staff who confirmed via PIN)
ALTER TABLE "bookings" RENAME COLUMN "staff_id" TO "rented_by_staff_id";

ALTER TABLE "bookings" RENAME CONSTRAINT "bookings_staff_id_fkey" TO "bookings_rented_by_staff_id_fkey";
