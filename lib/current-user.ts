import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { User } from "@supabase/supabase-js";
import { cache } from "react";

export const currentUser = cache(async () => {
  if (!isSupabaseConfigured()) return null;
  try {
    const client = await createClient();
    const { data: { user }, error } = await client.auth.getUser();
    return error ? null : user;
  } catch {
    return null;
  }
});

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function profileSources(user: User) {
  const provider = user.app_metadata?.provider;
  const identity = user.identities?.find(item => item.provider === provider)
    ?? user.identities?.find(item => item.provider.includes("naver") || item.provider.includes("kakao"));
  const sources = [record(identity?.identity_data), record(user.user_metadata)];
  return sources.flatMap(source => {
    if (!source) return [];
    const account = record(source.kakao_account);
    return [source, record(source.response), record(source.profile), account, record(account?.profile)]
      .filter((value): value is Record<string, unknown> => value !== null);
  });
}

function firstText(user: User, keys: string[]) {
  for (const source of profileSources(user)) {
    for (const key of keys) {
      const value = source[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }
  return null;
}

export function displayName(user: User) {
  return firstText(user, ["name", "full_name", "nickname", "user_name", "display_name", "preferred_username"])
    ?? "예? 사용자";
}

export function accountNickname(user: User) {
  // Prefer the provider's nickname over a real name or an email-derived display name.
  return (firstText(user, ["nickname", "preferred_username", "user_name", "display_name"])
    ?? displayName(user)).slice(0, 16);
}

export function profileImage(user: User) {
  const value = firstText(user, ["avatar_url", "picture", "profile_image", "profile_image_url", "thumbnail_image_url"]);
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === "http:" && ["kakaocdn.net", "pstatic.net"].some(domain => url.hostname === domain || url.hostname.endsWith(`.${domain}`))) {
      url.protocol = "https:";
    }
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}
