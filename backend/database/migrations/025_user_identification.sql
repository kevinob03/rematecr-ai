ALTER TABLE users ADD COLUMN IF NOT EXISTS national_id text;
CREATE UNIQUE INDEX IF NOT EXISTS users_national_id_unique
  ON users (national_id) WHERE national_id IS NOT NULL;
