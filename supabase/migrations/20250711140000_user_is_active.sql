-- Soft-delete staff via is_active (past bookings keep staff FK references)
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
