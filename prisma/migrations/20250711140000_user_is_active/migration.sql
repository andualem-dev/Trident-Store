-- Soft-delete staff via is_active (past bookings keep staff FK references)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true;
