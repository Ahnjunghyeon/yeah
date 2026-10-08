"use client";

import { useEffect } from "react";

const textInputTypes = new Set(["text", "search", "email", "tel", "url", "password", "number"]);

export function CenterFocusedInput() {
  useEffect(() => {
    const media = window.matchMedia("(max-width: 700px)");
    let settleTimer: ReturnType<typeof setTimeout> | undefined;

    const center = () => {
      if (!media.matches) return;
      const target = document.activeElement;
      if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
      if (target instanceof HTMLInputElement && !textInputTypes.has(target.type)) return;
      const viewport = window.visualViewport;
      const rect = target.getBoundingClientRect();
      const visibleTop = viewport?.offsetTop ?? 0;
      const visibleHeight = viewport?.height ?? window.innerHeight;
      const top = window.scrollY + rect.top - (visibleTop + (visibleHeight - rect.height) / 2);
      window.scrollTo({ top, behavior: "smooth" });
    };
    const onFocus = () => {
      window.requestAnimationFrame(center);
      clearTimeout(settleTimer);
      settleTimer = setTimeout(center, 320);
    };
    const onViewportResize = () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(center, 80);
    };

    document.addEventListener("focusin", onFocus);
    window.visualViewport?.addEventListener("resize", onViewportResize);
    return () => {
      document.removeEventListener("focusin", onFocus);
      window.visualViewport?.removeEventListener("resize", onViewportResize);
      clearTimeout(settleTimer);
    };
  }, []);

  return null;
}
