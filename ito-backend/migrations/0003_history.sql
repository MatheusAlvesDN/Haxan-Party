CREATE TABLE matches (
  id TEXT PRIMARY KEY,
  game_mode TEXT NOT NULL,            -- 'classic','impostor','whoami','whatdoyouknow','translator'
  host_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  room_code TEXT,                     -- NULL = partida local
  theme_ids TEXT NOT NULL DEFAULT '[]',
  config TEXT NOT NULL DEFAULT '{}',
  result TEXT NOT NULL DEFAULT '{}',
  started_at INTEGER,
  ended_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_matches_host ON matches(host_user_id, ended_at);

CREATE TABLE match_players (
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  player_name TEXT NOT NULL,
  score INTEGER,
  won INTEGER,                        -- 1/0/NULL (não se aplica)
  PRIMARY KEY (match_id, player_name)
);
CREATE INDEX idx_match_players_user ON match_players(user_id);

CREATE TABLE ai_usage (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day TEXT NOT NULL,                  -- 'YYYY-MM-DD' UTC
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
