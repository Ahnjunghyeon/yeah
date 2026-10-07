-- Run once (safe to repeat) in Supabase SQL Editor before deploying this version.
-- Existing anonymous questions and guesses are preserved and remain unclaimed.
ALTER TABLE public.questions ADD COLUMN IF NOT EXISTS user_id UUID;
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS user_id UUID;
CREATE INDEX IF NOT EXISTS questions_user_created_idx ON public.questions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS sessions_user_created_idx ON public.sessions(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS public.saved_questions (
  user_id UUID NOT NULL,
  question_id TEXT NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (user_id, question_id)
);
CREATE INDEX IF NOT EXISTS saved_questions_user_created_idx ON public.saved_questions(user_id, created_at DESC);
ALTER TABLE public.saved_questions ENABLE ROW LEVEL SECURITY;
