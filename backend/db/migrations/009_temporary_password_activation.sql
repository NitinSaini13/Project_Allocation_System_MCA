-- 009: Temporary Password-Based Account Activation
-- Safe, additive schema changes on `users` preserving all existing records.

ALTER TABLE users
    ADD COLUMN temp_password_hash VARCHAR(255) NULL AFTER password_hash,
    ADD COLUMN temp_password_expires_at DATETIME NULL AFTER temp_password_hash,
    ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE AFTER temp_password_expires_at,
    ADD COLUMN password_changed_at DATETIME NULL AFTER must_change_password;

ALTER TABLE users
    ADD INDEX idx_users_activation_state (account_status, must_change_password);
