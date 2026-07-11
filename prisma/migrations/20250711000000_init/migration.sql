-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('admin', 'staff');
CREATE TYPE "ItemStatus" AS ENUM ('available', 'rented', 'maintenance', 'retired');
CREATE TYPE "BookingStatus" AS ENUM ('booked', 'checked_out', 'returned', 'overdue', 'cancelled');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'staff',
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "items" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT,
    "brand" TEXT,
    "model" TEXT,
    "serial_number" TEXT,
    "condition" TEXT,
    "daily_rate" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status" "ItemStatus" NOT NULL DEFAULT 'available',
    "photo_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "clients" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "bookings" (
    "id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'booked',
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "total_price" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "booking_items" (
    "booking_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "daily_rate_at_booking" DECIMAL(10,2) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "booking_items_pkey" PRIMARY KEY ("booking_id","item_id")
);

CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "method" TEXT NOT NULL,
    "paid_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recorded_by" UUID NOT NULL,
    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "checkout_log" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "checked_out_by" UUID NOT NULL,
    "checked_out_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "checkout_log_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "checkin_log" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "checked_in_by" UUID NOT NULL,
    "checked_in_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "checkin_log_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "maintenance_log" (
    "id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "note" TEXT,
    "start_date" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "end_date" DATE,
    CONSTRAINT "maintenance_log_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "business_name" TEXT NOT NULL DEFAULT 'Trident Stores',
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "logo_url" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'ETB',
    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "items_serial_number_key" ON "items"("serial_number");
CREATE INDEX "items_status_idx" ON "items"("status");
CREATE INDEX "clients_phone_idx" ON "clients"("phone");
CREATE INDEX "bookings_status_idx" ON "bookings"("status");
CREATE INDEX "bookings_start_date_end_date_idx" ON "bookings"("start_date", "end_date");
CREATE INDEX "bookings_client_id_idx" ON "bookings"("client_id");
CREATE INDEX "booking_items_item_id_idx" ON "booking_items"("item_id");
CREATE INDEX "payments_booking_id_idx" ON "payments"("booking_id");
CREATE INDEX "maintenance_log_item_id_idx" ON "maintenance_log"("item_id");

-- Foreign keys
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "booking_items" ADD CONSTRAINT "booking_items_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "booking_items" ADD CONSTRAINT "booking_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payments" ADD CONSTRAINT "payments_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payments" ADD CONSTRAINT "payments_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "checkout_log" ADD CONSTRAINT "checkout_log_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "checkout_log" ADD CONSTRAINT "checkout_log_checked_out_by_fkey" FOREIGN KEY ("checked_out_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "checkin_log" ADD CONSTRAINT "checkin_log_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "checkin_log" ADD CONSTRAINT "checkin_log_checked_in_by_fkey" FOREIGN KEY ("checked_in_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "maintenance_log" ADD CONSTRAINT "maintenance_log_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Checks
ALTER TABLE "items" ADD CONSTRAINT "items_daily_rate_check" CHECK ("daily_rate" >= 0);
ALTER TABLE "items" ADD CONSTRAINT "items_condition_check" CHECK ("condition" IS NULL OR "condition" IN ('new','excellent','good','fair','poor'));
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_dates_check" CHECK ("end_date" >= "start_date");
ALTER TABLE "booking_items" ADD CONSTRAINT "booking_items_dates_check" CHECK ("end_date" >= "start_date");
ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_check" CHECK ("amount" > 0);
ALTER TABLE "payments" ADD CONSTRAINT "payments_method_check" CHECK ("method" IN ('cash','bank_transfer','card','other'));

-- Extensions + no-overlap constraint (hard rule per spec)
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "booking_items"
  ADD CONSTRAINT "booking_items_no_overlap"
  EXCLUDE USING gist (
    "item_id" WITH =,
    daterange("start_date", "end_date", '[)') WITH &&
  ) WHERE ("is_active");

-- Reject booking items in maintenance/retired
CREATE OR REPLACE FUNCTION guard_bookable_items()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE s "ItemStatus";
BEGIN
  SELECT status INTO s FROM items WHERE id = NEW.item_id;
  IF s IN ('maintenance', 'retired') THEN
    RAISE EXCEPTION 'Item % is not available for booking (status: %)', NEW.item_id, s
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER booking_items_bookable
  BEFORE INSERT OR UPDATE ON booking_items
  FOR EACH ROW EXECUTE FUNCTION guard_bookable_items();

-- Sync is_active when booking status changes
CREATE OR REPLACE FUNCTION sync_booking_items_active()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE booking_items
    SET is_active = (NEW.status <> 'cancelled')
    WHERE booking_id = NEW.id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER bookings_sync_active
  AFTER UPDATE OF status ON bookings
  FOR EACH ROW EXECUTE FUNCTION sync_booking_items_active();

-- Default settings row
INSERT INTO "settings" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;
