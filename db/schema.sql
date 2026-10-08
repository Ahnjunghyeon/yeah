CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('word', 'drawing')),
  answer TEXT NOT NULL,
  answer_normalized TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT '',
  hint TEXT NOT NULL DEFAULT '',
  hint2 TEXT NOT NULL DEFAULT '',
  drawing TEXT,
  drawing_aspect DOUBLE PRECISION NOT NULL DEFAULT 1.4705882352941178,
  creator TEXT NOT NULL DEFAULT '',
  anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  message TEXT NOT NULL DEFAULT '',
  manage_hash TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  solved_at BIGINT,
  nickname TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS guesses (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  value TEXT NOT NULL,
  normalized TEXT NOT NULL,
  correct BOOLEAN NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_question_solved_idx ON sessions(question_id, solved_at);
CREATE INDEX IF NOT EXISTS guesses_question_wrong_normalized_idx ON guesses(question_id, correct, normalized);
CREATE INDEX IF NOT EXISTS guesses_session_question_idx ON guesses(session_id, question_id);

-- Existing anonymous rows remain unclaimed. New signed-in activity is linked by Auth user ID.
ALTER TABLE questions ADD COLUMN IF NOT EXISTS user_id UUID;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS user_id UUID;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS profile_image TEXT;
CREATE INDEX IF NOT EXISTS questions_user_created_idx ON questions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS sessions_user_created_idx ON sessions(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS saved_questions (
  user_id UUID NOT NULL,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, question_id)
);
CREATE INDEX IF NOT EXISTS saved_questions_user_created_idx ON saved_questions(user_id, created_at DESC);

-- The application accesses these tables through its server-only DATABASE_URL.
ALTER TABLE saved_questions ENABLE ROW LEVEL SECURITY;
