export type SocialProviderProfile = {
  name: string | null;
  nickname: string | null;
  image: string | null;
};

function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function string(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function safeImage(value: unknown, allowedHosts: string[]): string | null {
  const raw = string(value);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || !allowedHosts.some(host => url.hostname === host || url.hostname.endsWith(`.${host}`))) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export async function fetchSocialProviderProfile(provider: string, token: string): Promise<SocialProviderProfile | null> {
  const isNaver = provider === "custom:naver" || provider === "naver";
  const isKakao = provider === "custom:kakao" || provider === "kakao";
  if (!token || (!isNaver && !isKakao)) return null;

  try {
    const response = await fetch(isNaver ? "https://openapi.naver.com/v1/nid/me" : "https://kapi.kakao.com/v2/user/me", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!response.ok) return null;
    const payload = object(await response.json());
    if (!payload) return null;

    if (isNaver) {
      const profile = object(payload.response);
      if (!profile) return null;
      return {
        name: string(profile.name),
        nickname: string(profile.nickname),
        image: safeImage(profile.profile_image, ["pstatic.net", "naver.com"]),
      };
    }

    const account = object(payload.kakao_account);
    const profile = object(account?.profile) ?? object(payload.properties);
    return {
      name: string(profile?.nickname),
      nickname: string(profile?.nickname),
      image: safeImage(profile?.profile_image_url ?? profile?.thumbnail_image_url, ["kakaocdn.net"]),
    };
  } catch {
    // A provider profile lookup must not make otherwise successful sign-in fail.
    return null;
  }
}
