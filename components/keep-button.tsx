"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Check } from "lucide-react";

export function KeepButton({ id, refreshOnChange = false }: { id: string; refreshOnChange?: boolean }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [login, setLogin] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/questions/${id}/keep`).then(r => r.json()).then((value: { saved: boolean }) => { if (!cancelled) setSaved(value.saved); })
      .catch(() => { if (!cancelled) setError("킵 상태를 확인하지 못했어요."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  async function toggle() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/questions/${id}/keep`, { method: saved ? "DELETE" : "POST" });
      const data = await response.json() as { saved?: boolean; error?: string };
      if (response.status === 401) { setLogin(true); return; }
      if (!response.ok) throw new Error(data.error || "킵을 변경하지 못했어요.");
      setSaved(Boolean(data.saved));
      if (refreshOnChange) router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "잠시 후 다시 시도해 주세요."); }
    finally { setBusy(false); }
  }
  return <div className="keep-action">
    {login ? <Link className="keep-toggle" href={`/login?next=${encodeURIComponent(`/p/${id}`)}`}><Bookmark size={17} /> 로그인하고 킵하기</Link> : <button className="keep-toggle" type="button" onClick={toggle} disabled={loading || busy}>{saved ? <Check size={17} /> : <Bookmark size={17} />}{loading ? "확인 중..." : saved ? "킵했어요 · 해제" : "이 문제 킵하기"}</button>}
    {error && <p role="alert" className="keep-error">{error}</p>}
  </div>;
}
