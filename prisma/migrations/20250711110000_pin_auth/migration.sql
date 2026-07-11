-- Switch staff auth from email/password to 4-digit PIN
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_email_key";
ALTER TABLE "users" DROP COLUMN IF EXISTS "email";
ALTER TABLE "users" RENAME COLUMN "password_hash" TO "pin_hash";
