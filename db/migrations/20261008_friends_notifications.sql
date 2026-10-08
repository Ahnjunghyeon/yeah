-- Run after 20261007_account_keep.sql and 20261008_solver_profile.sql.
-- This file can be run again safely. Existing questions and answers are preserved.
CREATE TABLE IF NOT EXISTS public.user_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  friend_code TEXT NOT NULL UNIQUE,
  nickname TEXT NOT NULL,
  profile_image TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS public.friendships (
  user_low UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  user_high UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('pending','accepted')),
  created_at BIGINT NOT NULL,
  accepted_at BIGINT,
  PRIMARY KEY(user_low,user_high),
  CHECK (user_low < user_high),
  CHECK (requested_by IN (user_low,user_high))
);
CREATE INDEX IF NOT EXISTS friendships_high_idx ON public.friendships(user_high,status);
CREATE TABLE IF NOT EXISTS public.question_invitations (
  question_id TEXT NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  sent_at BIGINT NOT NULL,
  completed_at BIGINT,
  PRIMARY KEY(question_id,recipient_id),
  CHECK (sender_id <> recipient_id)
);
CREATE INDEX IF NOT EXISTS invitations_recipient_idx ON public.question_invitations(recipient_id,sent_at DESC);
CREATE TABLE IF NOT EXISTS public.app_notifications (
  id UUID PRIMARY KEY,
  recipient_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES public.user_profiles(user_id) ON DELETE CASCADE,
  question_id TEXT REFERENCES public.questions(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('friend_request','friend_accept','question_invite','question_solved','question_finished')),
  created_at BIGINT NOT NULL,
  read_at BIGINT,
  CHECK (recipient_id <> actor_id)
);
CREATE INDEX IF NOT EXISTS app_notifications_inbox_idx ON public.app_notifications(recipient_id,created_at DESC);
-- Browser clients never access these tables. All reads and writes go through
-- authenticated server routes with explicit owner/recipient checks.
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_notifications ENABLE ROW LEVEL SECURITY;
