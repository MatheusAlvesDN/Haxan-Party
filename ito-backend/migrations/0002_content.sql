-- Conteúdo dos jogos (porta de ito-web/backend/app/models/game.py)
CREATE TABLE games (
  id TEXT PRIMARY KEY,               -- 'classic','impostor','whoami','whatdoyouknow','translator'
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT NOT NULL DEFAULT 'Gamepad2',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE themes (
  id TEXT PRIMARY KEY,               -- oficial: '<game>_<orig>' | custom: 'custom_<uuid>'
  original_theme_id TEXT NOT NULL,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  owner_id TEXT REFERENCES users(id) ON DELETE CASCADE, -- NULL = tema oficial
  name TEXT NOT NULL,
  description TEXT,
  color TEXT NOT NULL DEFAULT 'bg-slate-200',
  text_color TEXT NOT NULL DEFAULT 'text-slate-900',
  button_color TEXT,
  icon TEXT NOT NULL DEFAULT 'Star',
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX idx_themes_game ON themes(game_id, owner_id);
CREATE INDEX idx_themes_owner ON themes(owner_id);

CREATE TABLE questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  theme_id TEXT NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
  content TEXT NOT NULL
);
CREATE INDEX idx_questions_theme ON questions(theme_id);

CREATE TABLE impostor_scenarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  theme_id TEXT NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
  honest TEXT NOT NULL,
  impostor_variations TEXT NOT NULL   -- JSON string[]
);
CREATE INDEX idx_scenarios_theme ON impostor_scenarios(theme_id);

CREATE TABLE whoami_personalities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  theme_id TEXT NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
  name TEXT NOT NULL
);
CREATE INDEX idx_personalities_theme ON whoami_personalities(theme_id);
