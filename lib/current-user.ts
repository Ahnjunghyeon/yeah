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
  // Providers can wrap userinfo in response/profile/user_metadata. Keep the
  // active identity first so a linked account does not overwrite its name.
  const profiles: Record<string, unknown>[] = [];
  for (const source of sources) {
    if (!source) continue;
    const queue: Array<{ value: Record<string, unknown>; depth: number }> = [{ value: source, depth: 0 }];
    const seen = new Set<Record<string, unknown>>();
    while (queue.length) {
      const { value, depth } = queue.shift()!;
      if (seen.has(value)) continue;
      seen.add(value);
      profiles.push(value);
      if (depth >= 3) continue;
      for (const key of ["response", "profile", "kakao_account", "userinfo", "user_info", "user_metadata", "raw_user_meta_data"]) {
        const nested = record(value[key]);
        if (nested) queue.push({ value: nested, depth: depth + 1 });
      }
    }
  }
  return profiles;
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

export function solverDisplayName(user: User) {
  // The name shown while solving and saved with a guess must match My Page.
  return displayName(user).slice(0, 16);
}

export function loginProviderLabel(user: User) {
  const provider = typeof user.app_metadata?.provider === "string" ? user.app_metadata.provider.toLowerCase() : "";
  if (provider.includes("kakao")) return "카카오 로그인";
  if (provider.includes("naver")) return "네이버 로그인";
  const linked = (user.identities ?? []).map(identity => identity.provider.toLowerCase());
  if (linked.length === 1 && linked[0].includes("kakao")) return "카카오 로그인";
  if (linked.length === 1 && linked[0].includes("naver")) return "네이버 로그인";
  return "연결된 계정";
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
