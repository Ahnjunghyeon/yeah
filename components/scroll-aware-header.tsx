"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export function ScrollAwareHeader() {
  const pathname = usePathname();

  useEffect(() => {
    const header = document.querySelector<HTMLElement>("header.topbar");
    const profile = document.querySelector<HTMLElement>(".global-profile");
    const targets = [header, profile].filter((item): item is HTMLElement => Boolean(item));
    if (!targets.length) return;

    const media = window.matchMedia("(max-width: 700px)");
    let lastDirectionY = window.scrollY;
    let frame = 0;
    const setHidden = (hidden: boolean) => targets.forEach((target) => target.classList.toggle("scroll-ui-hidden", hidden));

    const reset = () => {
      lastDirectionY = window.scrollY;
      setHidden(false);
    };
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        if (!media.matches || y < 64) {
          setHidden(false);
          lastDirectionY = y;
        } else if (y - lastDirectionY > 9) {
          setHidden(true);
          lastDirectionY = y;
        } else if (lastDirectionY - y > 7) {
          setHidden(false);
          lastDirectionY = y;
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", reset, { passive: true });
    reset();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", reset);
      if (frame) window.cancelAnimationFrame(frame);
      setHidden(false);
    };
  }, [pathname]);

  return null;
}
