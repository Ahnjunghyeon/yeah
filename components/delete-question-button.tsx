"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

export function DeleteQuestionButton({ id, redirectTo, compact = false }: { id: string; redirectTo?: "/account"; compact?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    const destination = redirectTo ? " 삭제하면 마이페이지로 돌아갑니다." : "";
    if (!window.confirm(`문제를 삭제할까요? 공유 링크와 친구들의 도전 기록도 함께 삭제되고 되돌릴 수 없어요.${destination}`)) return;
    setPending(true); setError("");
    try {
      const response = await fetch(`/api/questions/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json() as { error?: string };
        throw new Error(data.error || "삭제하지 못했어요.");
      }
      if (redirectTo) router.replace(redirectTo);
      else router.refresh();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "잠시 후 다시 시도해 주세요."); }
    finally { setPending(false); }
  }

  return <span className={`record-delete-control${compact ? " is-compact" : ""}`}><button type="button" className="record-delete" disabled={pending} onClick={remove} aria-label={pending ? "문제 삭제 중" : "문제 삭제"} title="문제 삭제"><Trash2 size={15} aria-hidden="true" /> {!compact && (pending ? "삭제 중" : "삭제")}</button>{error && <small role="alert">{error}</small>}</span>;
}
