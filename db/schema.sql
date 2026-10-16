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

-- Authenticated friend requests, invitations and in-app notifications.
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  friend_code TEXT NOT NULL UNIQUE, nickname TEXT NOT NULL, profile_image TEXT,
  created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS friendships (
  user_low UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  user_high UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending','accepted')),
  created_at BIGINT NOT NULL, accepted_at BIGINT,
  PRIMARY KEY (user_low,user_high), CHECK (user_low < user_high),
  CHECK (requested_by IN (user_low,user_high))
);
CREATE INDEX IF NOT EXISTS friendships_high_idx ON friendships(user_high,status);
CREATE TABLE IF NOT EXISTS user_blocks (
  blocker_id UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (blocker_id,blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX IF NOT EXISTS user_blocks_blocked_idx ON user_blocks(blocked_id,blocker_id);
CREATE TABLE IF NOT EXISTS question_invitations (
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  sent_at BIGINT NOT NULL, completed_at BIGINT,
  PRIMARY KEY (question_id,recipient_id), CHECK (sender_id <> recipient_id)
);
CREATE INDEX IF NOT EXISTS invitations_recipient_idx ON question_invitations(recipient_id,sent_at DESC);
CREATE TABLE IF NOT EXISTS app_notifications (
  id UUID PRIMARY KEY,
  recipient_id UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  question_id TEXT REFERENCES questions(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('friend_request','friend_accept','question_invite','question_solved','question_finished','room_invite')),
  created_at BIGINT NOT NULL, read_at BIGINT,
  CHECK (recipient_id <> actor_id)
);
CREATE INDEX IF NOT EXISTS app_notifications_inbox_idx ON app_notifications(recipient_id,created_at DESC);
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE question_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_notifications ENABLE ROW LEVEL SECURITY;

-- Logged-in multiplayer rooms: see db/migrations/20261013_member_rooms.sql.
CREATE TABLE IF NOT EXISTS game_rooms (
  id TEXT PRIMARY KEY,
  host_user_id UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  game_type TEXT NOT NULL CHECK(game_type IN ('mafia','relay')),
  visibility TEXT NOT NULL CHECK(visibility IN ('public','friends')),
  status TEXT NOT NULL CHECK(status IN ('waiting','drawing','voting','relay','finished')),
  seed_word TEXT NOT NULL,
  odd_word TEXT,
  odd_user_id UUID,
  guesser_user_id UUID,
  winner TEXT CHECK(winner IN ('players','mafia')),
  phase_ends_at BIGINT,
  turn_index INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL
);
-- One score row per participant and round; test bots use generated UUIDs too.
CREATE TABLE IF NOT EXISTS public.room_round_scores (
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  round_id UUID NOT NULL,
  user_id UUID NOT NULL,
  game_type TEXT NOT NULL CHECK (game_type IN ('mafia','relay')),
  role TEXT NOT NULL CHECK (role IN ('mafia','citizen','guesser','drawer')),
  points INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
  created_at BIGINT NOT NULL,
  PRIMARY KEY (room_id, round_id, user_id)
);
CREATE INDEX IF NOT EXISTS room_round_scores_room_user_idx ON public.room_round_scores(room_id,user_id,created_at DESC);
ALTER TABLE public.room_round_scores ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS game_members (
  room_id TEXT NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  ready BOOLEAN NOT NULL DEFAULT FALSE,
  drawing TEXT,
  drawing_aspect DOUBLE PRECISION NOT NULL DEFAULT 1.4705882352941178,
  vote_for UUID,
  joined_at BIGINT NOT NULL,
  PRIMARY KEY(room_id,user_id)
);
CREATE TABLE IF NOT EXISTS relay_entries (
  room_id TEXT NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
  turn_index INTEGER NOT NULL,
  user_id UUID NOT NULL REFERENCES user_profiles(user_id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('drawing','guess')),
  word TEXT,
  drawing TEXT,
  drawing_aspect DOUBLE PRECISION NOT NULL DEFAULT 1.4705882352941178,
  created_at BIGINT NOT NULL,
  PRIMARY KEY(room_id,turn_index)
);
CREATE INDEX IF NOT EXISTS game_rooms_board_idx ON game_rooms(visibility,status,created_at DESC);
CREATE INDEX IF NOT EXISTS game_rooms_host_idx ON game_rooms(host_user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS game_rooms_expiry_idx ON game_rooms(expires_at);
CREATE INDEX IF NOT EXISTS game_members_user_idx ON game_members(user_id,room_id);
ALTER TABLE game_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE relay_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_notifications ADD COLUMN IF NOT EXISTS room_id TEXT REFERENCES game_rooms(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS app_notifications_room_invite_idx ON app_notifications(room_id,recipient_id) WHERE kind='room_invite';

-- Solo tests use the same game rooms and channels, but bot seats have no auth user.
ALTER TABLE game_rooms ADD COLUMN IF NOT EXISTS test_mode BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS room_test_bots (
  room_id TEXT NOT NULL REFERENCES game_rooms(id) ON DELETE CASCADE,
  bot_id UUID NOT NULL DEFAULT gen_random_uuid(),
  nickname TEXT NOT NULL,
  ready BOOLEAN NOT NULL DEFAULT FALSE,
  drawing TEXT,
  drawing_aspect DOUBLE PRECISION NOT NULL DEFAULT 1.4705882352941178,
  vote_for UUID,
  joined_at BIGINT NOT NULL,
  PRIMARY KEY(room_id,bot_id)
);
ALTER TABLE relay_entries ADD COLUMN IF NOT EXISTS bot_id UUID;
ALTER TABLE room_test_bots ENABLE ROW LEVEL SECURITY;

-- v19 columns and bounded live checkpoints. Apply db/UPDATE_V19.sql for realtime functions/policies.
ALTER TABLE public.game_rooms ADD COLUMN IF NOT EXISTS round_id UUID NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE public.game_rooms ADD COLUMN IF NOT EXISTS state_version BIGINT NOT NULL DEFAULT 1;
ALTER TABLE public.game_rooms ADD COLUMN IF NOT EXISTS bot_run_until BIGINT NOT NULL DEFAULT 0;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS allow_room_invites BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS last_seen_at BIGINT NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS profiles_invitable_idx ON public.user_profiles(last_seen_at DESC) WHERE allow_room_invites=true;
CREATE TABLE IF NOT EXISTS public.room_live_drawings (
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL,
  round_id UUID NOT NULL,
  turn_index INTEGER NOT NULL,
  version BIGINT NOT NULL,
  strokes JSONB NOT NULL CHECK(jsonb_typeof(strokes)='array'),
  active JSONB,
  aspect DOUBLE PRECISION NOT NULL CHECK(aspect BETWEEN .3 AND 6),
  updated_at BIGINT NOT NULL,
  PRIMARY KEY(room_id,actor_id)
);
ALTER TABLE public.room_live_drawings ENABLE ROW LEVEL SECURITY;

-- Bounded prompt history: one row per person and pair, updated after each played round.
CREATE TABLE IF NOT EXISTS public.room_word_history (
  user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  pair_key TEXT NOT NULL,
  category TEXT NOT NULL,
  used_at BIGINT NOT NULL,
  PRIMARY KEY(user_id,pair_key)
);
ALTER TABLE public.room_word_history ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public.room_chat_cooldowns (
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  last_sent_at BIGINT NOT NULL,
  PRIMARY KEY(room_id,user_id)
);
ALTER TABLE public.room_chat_cooldowns ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public.room_chat_messages (
  id UUID PRIMARY KEY,
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  round_id UUID NOT NULL,
  turn_index INTEGER NOT NULL,
  user_id UUID NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('lobby','mafia','relay','result')),
  text TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 140),
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS room_chat_history_idx ON public.room_chat_messages(room_id,round_id,kind,created_at DESC);
ALTER TABLE public.room_chat_messages ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public.room_reaction_cooldowns (
  room_id TEXT NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  last_sent_at BIGINT NOT NULL,
  PRIMARY KEY(room_id,user_id)
);
ALTER TABLE public.room_reaction_cooldowns ENABLE ROW LEVEL SECURITY;
