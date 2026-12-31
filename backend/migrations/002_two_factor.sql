-- Optional migration for per-user email 2FA toggle.
-- Global control is also supported via EMAIL_2FA_ENABLED=true|false in backend/.env.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE;
