CREATE TABLE IF NOT EXISTS users (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email           TEXT      NOT NULL UNIQUE,
  password_hash   TEXT      NOT NULL,
  nickname        TEXT      NOT NULL,
  role            TEXT      NOT NULL DEFAULT 'MEMBER',
  api_token_hash  TEXT      UNIQUE,
  created_at      TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id      BIGINT    NOT NULL REFERENCES users(id),
  model_id      BIGINT,
  name          TEXT      NOT NULL,
  description   TEXT,
  kind          TEXT      NOT NULL,
  method        TEXT      NOT NULL,
  seed          INTEGER   NOT NULL,
  eval_set      TEXT      NOT NULL,
  initial_pose  TEXT      NOT NULL,
  env_version   TEXT      NOT NULL,
  code_version  TEXT,
  config_json   TEXT,
  source        TEXT      NOT NULL DEFAULT 'GENERATED',
  status        TEXT      NOT NULL DEFAULT 'CREATED',
  archived      BOOLEAN   NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMP NOT NULL,
  updated_at    TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS models (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id       BIGINT    NOT NULL REFERENCES users(id),
  source_run_id  BIGINT    REFERENCES runs(id),
  version        TEXT      NOT NULL,
  description    TEXT,
  original_name  TEXT      NOT NULL,
  storage_key    TEXT      NOT NULL UNIQUE,
  size           BIGINT    NOT NULL,
  sha256         TEXT      NOT NULL,
  uploaded_at    TIMESTAMP NOT NULL
);

ALTER TABLE runs ADD CONSTRAINT fk_runs_model FOREIGN KEY (model_id) REFERENCES models(id);

CREATE TABLE IF NOT EXISTS attachments (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run_id         BIGINT    NOT NULL REFERENCES runs(id),
  kind           TEXT      NOT NULL,
  original_name  TEXT      NOT NULL,
  storage_key    TEXT      NOT NULL UNIQUE,
  content_type   TEXT      NOT NULL,
  size           BIGINT    NOT NULL,
  uploaded_at    TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS episodes (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run_id         BIGINT           NOT NULL REFERENCES runs(id),
  episode_no     INTEGER          NOT NULL,
  start_pos      TEXT             NOT NULL,
  success        BOOLEAN          NOT NULL,
  failure_type   TEXT,
  reward_sum     DOUBLE PRECISION NOT NULL,
  steps          INTEGER          NOT NULL,
  video_id       BIGINT           REFERENCES attachments(id),
  recorded_at    TIMESTAMP        NOT NULL,
  UNIQUE (run_id, episode_no)
);

CREATE INDEX IF NOT EXISTS idx_runs_owner   ON runs(owner_id, archived);
CREATE INDEX IF NOT EXISTS idx_episodes_run ON episodes(run_id, success);
