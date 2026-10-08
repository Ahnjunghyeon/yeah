-- Run once in Supabase SQL Editor before deploying this update. Safe to repeat.
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS profile_image TEXT;
