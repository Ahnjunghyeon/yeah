"use client";

import { useEffect } from "react";
import { readPreferences } from "@/lib/user-preferences";

export function PreferencesBoot() {
  useEffect(() => {
    const apply = () => { document.documentElement.dataset.reduceMotion = String(readPreferences().reduceMotion); };
    apply();
    window.addEventListener("storage", apply);
    window.addEventListener("yoiyoi:preferences", apply);
    return () => { window.removeEventListener("storage", apply); window.removeEventListener("yoiyoi:preferences", apply); };
  }, []);
  return null;
}
