export type Preferences = { badge: boolean; reduceMotion: boolean };

const key = "yoiyoi:preferences";
export const defaults: Preferences = { badge: true, reduceMotion: false };

export function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "{}") as Partial<Preferences>;
    return {
      badge: typeof saved.badge === "boolean" ? saved.badge : defaults.badge,
      reduceMotion: typeof saved.reduceMotion === "boolean" ? saved.reduceMotion : defaults.reduceMotion,
    };
  } catch { return defaults; }
}

export function savePreferences(value: Preferences) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Still apply during this visit. */ }
  document.documentElement.dataset.reduceMotion = String(value.reduceMotion);
  window.dispatchEvent(new Event("yoiyoi:preferences"));
}
