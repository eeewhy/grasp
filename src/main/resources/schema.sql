CREATE TABLE IF NOT EXISTS users (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  email           TEXT    NOT NULL UNIQUE,
  password_hash   TEXT    NOT NULL,
  nickname        TEXT    NOT NULL,
  role            TEXT    NOT NULL DEFAULT 'MEMBER',
  api_token_hash  TEXT    UNIQUE,
  created_at      TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id      INTEGER NOT NULL REFERENCES users(id),
  model_id      INTEGER REFERENCES models(id),
  name          TEXT    NOT NULL,
  description   TEXT,
  kind          TEXT    NOT NULL,
  method        TEXT    NOT NULL,
  seed          INTEGER NOT NULL,
  eval_set      TEXT    NOT NULL,
  initial_pose  TEXT    NOT NULL,
  env_version   TEXT    NOT NULL,
  code_version  TEXT,
  config_json   TEXT,
  source        TEXT    NOT NULL DEFAULT 'GENERATED',
  status        TEXT    NOT NULL DEFAULT 'CREATED',
  archived      INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT    NOT NULL,
  updated_at    TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS models (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id       INTEGER NOT NULL REFERENCES users(id),
  source_run_id  INTEGER REFERENCES runs(id),
  version        TEXT    NOT NULL,
  description    TEXT,
  original_name  TEXT    NOT NULL,
  storage_key    TEXT    NOT NULL UNIQUE,
  size           INTEGER NOT NULL,
  sha256         TEXT    NOT NULL,
  uploaded_at    TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS attachments (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id         INTEGER NOT NULL REFERENCES runs(id),
  kind           TEXT    NOT NULL,
  original_name  TEXT    NOT NULL,
  storage_key    TEXT    NOT NULL UNIQUE,
  content_type   TEXT    NOT NULL,
  size           INTEGER NOT NULL,
  uploaded_at    TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS episodes (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id         INTEGER NOT NULL REFERENCES runs(id),
  episode_no     INTEGER NOT NULL,
  start_pos      TEXT    NOT NULL,
  success        INTEGER NOT NULL,
  failure_type   TEXT,
  reward_sum     REAL    NOT NULL,
  steps          INTEGER NOT NULL,
  video_id       INTEGER REFERENCES attachments(id),
  recorded_at    TEXT    NOT NULL,
  UNIQUE (run_id, episode_no)
);

CREATE INDEX IF NOT EXISTS idx_runs_owner   ON runs(owner_id, archived);
CREATE INDEX IF NOT EXISTS idx_episodes_run ON episodes(run_id, success);