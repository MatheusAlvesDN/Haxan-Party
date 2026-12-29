-- ============================================================================
-- 0007_whoami_if.sql — Persistência do jogo independente whoami-IF
-- ============================================================================

CREATE TABLE IF NOT EXISTS whoami_if_people (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  nickname TEXT NOT NULL DEFAULT '',
  course TEXT NOT NULL DEFAULT '',
  grad_year INTEGER,
  description TEXT NOT NULL DEFAULT '',
  studied_at_if INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_whoami_if_people_active
  ON whoami_if_people(is_active, created_at DESC);

CREATE TABLE IF NOT EXISTS whoami_if_photos (
  id TEXT PRIMARY KEY,
  person_id TEXT NOT NULL REFERENCES whoami_if_people(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('if', 'current')),
  photo_key TEXT NOT NULL,
  photo_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_whoami_if_photos_person
  ON whoami_if_photos(person_id, category, sort_order);

CREATE TABLE IF NOT EXISTS whoami_if_scores (
  id TEXT PRIMARY KEY,
  player_name TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  total_rounds INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_whoami_if_scores_rank
  ON whoami_if_scores(score DESC, created_at ASC);
