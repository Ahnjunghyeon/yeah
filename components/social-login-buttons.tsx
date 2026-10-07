"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";

type Provider = "custom:kakao" | "custom:naver";

export function SocialLoginButtons() {
  const [pending, setPending] = useState<Provider | null>(null);
  const [error, setError] = useState("");

  async function signIn(provider: Provider) {
    if (pending) return;
    setPending(provider);
    setError("");
    try {
      const supabase = createClient();
      const callback = new URL("/auth/callback", window.location.origin);
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: callback.toString() },
      });
      if (authError) throw authError;
    } catch {
      setError("로그인을 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요.");
      setPending(null);
    }
  }

  return <div className="social-login-actions">
    <button type="button" className="social-login-button kakao-login" onClick={() => signIn("custom:kakao")} disabled={pending !== null}>
      <span className="social-login-icon" aria-hidden="true">K</span>{pending === "custom:kakao" ? "카카오로 이동 중..." : "카카오로 시작하기"}
    </button>
    <button type="button" className="social-login-button naver-login" onClick={() => signIn("custom:naver")} disabled={pending !== null}>
      <span className="social-login-icon" aria-hidden="true">N</span>{pending === "custom:naver" ? "네이버로 이동 중..." : "네이버로 시작하기"}
    </button>
    {error && <p className="login-error" role="alert">{error}</p>}
  </div>;
}
