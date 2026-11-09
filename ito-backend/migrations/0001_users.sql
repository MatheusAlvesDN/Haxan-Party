CREATE TABLE users (
  id TEXT PRIMARY KEY,                -- uuid
  email TEXT UNIQUE COLLATE NOCASE,
  password_hash TEXT,                 -- 'pbkdf2$<iter>$<salt b64>$<hash b64>'
  google_sub TEXT UNIQUE,
  display_name TEXT NOT NULL,
  avatar TEXT,                        -- 'style:seed' (DiceBear)
  is_guest INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE refresh_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,    -- sha256 hex
  expires_at INTEGER NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_refresh_user ON refresh_tokens(user_id);

CREATE TABLE user_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  audio_muted INTEGER NOT NULL DEFAULT 0,
  prefs TEXT NOT NULL DEFAULT '{}',   -- JSON livre
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE saved_players (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  avatar TEXT,
  last_used_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (user_id, name)
);
