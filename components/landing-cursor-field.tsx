"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";

const CursorRingField = dynamic(() => import("@/components/cursor-ring-field"), {
  ssr: false,
  loading: () => null,
});

/**
 * Decorative home-page effect only. The WebGL module is loaded only on a
 * visible desktop with a fine pointer, and is unmounted when hidden.
 */
export function LandingCursorField() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const desktop = window.matchMedia("(min-width: 900px) and (hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let pageVisible = document.visibilityState === "visible";

    const update = () => setEnabled(desktop.matches && !reducedMotion.matches && visible && pageVisible);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }, { rootMargin: "80px" });
    const onVisibility = () => {
      pageVisible = document.visibilityState === "visible";
      update();
    };

    observer.observe(host);
    desktop.addEventListener("change", update);
    reducedMotion.addEventListener("change", update);
    document.addEventListener("visibilitychange", onVisibility);
    update();

    return () => {
      observer.disconnect();
      desktop.removeEventListener("change", update);
      reducedMotion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <div ref={hostRef} className="landing-cursor-field" aria-hidden="true">
    {enabled && <CursorRingField
      background="transparent"
      colors={["#b5a9e8", "#c9d8d0", "#e3bfd0"]}
      density={72}
      dotSize={58}
      speed={2.5}
      cameraDistance={170}
      ring={{ push: 22, width: 12, radius: 14, turbulence: 35 }}
    />}
  </div>;
}
