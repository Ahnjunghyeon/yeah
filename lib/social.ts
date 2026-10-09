import { randomBytes } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { db } from "@/lib/game";
import { accountNickname, profileImage } from "@/lib/current-user";
import type { SocialProviderProfile } from "@/lib/social-provider-profile";

export function friendPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export async function ensureProfile(user: User, providerProfile?: SocialProviderProfile | null) {
  const now = Date.now();
  const name = (providerProfile?.nickname || providerProfile?.name || accountNickname(user)).slice(0, 16);
  const image = providerProfile?.image || profileImage(user);
  const code = randomBytes(8).toString("hex");
  const [profile] = await db()`INSERT INTO user_profiles
    (user_id,friend_code,nickname,profile_image,created_at,updated_at)
    VALUES (${user.id},${code},${name},${image},${now},${now})
    ON CONFLICT (user_id) DO UPDATE SET nickname=EXCLUDED.nickname,
      profile_image=COALESCE(EXCLUDED.profile_image,user_profiles.profile_image),updated_at=EXCLUDED.updated_at
    RETURNING user_id,friend_code,nickname,profile_image`;
  return profile;
}
