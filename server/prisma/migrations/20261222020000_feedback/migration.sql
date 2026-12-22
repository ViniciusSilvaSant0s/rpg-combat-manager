ALTER TABLE app_users ADD COLUMN admin BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE feedback (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id VARCHAR(128) NOT NULL REFERENCES app_users(id), title VARCHAR(255) NOT NULL, description TEXT NOT NULL, type VARCHAR(16) NOT NULL CHECK (type IN ('bug', 'improvement')), created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX feedback_type_created_at_id_idx ON feedback(type, created_at, id);
