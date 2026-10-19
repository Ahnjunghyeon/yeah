"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, DoorOpen } from "lucide-react";

/** One request on entry, only for authenticated visitors; never infers a live room. */
export function ResumeGame({ signedIn }: { signedIn: boolean }) {
  const [room, setRoom] = useState<{ id: string; title: string } | null>(null);
  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    void fetch("/api/rooms?scope=mine", { signal: controller.signal, cache: "no-store" })
      .then(async response => response.ok ? response.json() : null)
      .then(data => {
        if (!controller.signal.aborted) setRoom(data?.rooms?.find((item: { status: string }) => item.status !== "finished") ?? null);
      }).catch(() => {});
    return () => controller.abort();
  }, [signedIn]);
  if (!room) return null;
  return <Link className="app-quiz-link app-resume" href={`/rooms/${room.id}`}><DoorOpen size={24} aria-hidden="true" /><span><strong>게임으로 돌아가기</strong><small>{room.title}</small></span><ArrowRight size={20} aria-hidden="true" /></Link>;
}
