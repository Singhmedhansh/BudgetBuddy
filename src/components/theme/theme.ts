export type ThemePreference = "light" | "dark" | "system";
export const THEME_KEY = "bb-theme";

export function readStoredTheme(): ThemePreference {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === "light" || v === "dark" || v === "system") return v;
  } catch {
    /* storage unavailable */
  }
  return "system";
}

export function resolveTheme(pref: ThemePreference): "light" | "dark" {
  if (pref === "system") return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  return pref;
}

export function applyTheme(pref: ThemePreference): void {
  document.documentElement.dataset.theme = resolveTheme(pref);
}

/**
 * Inline script run before first paint so the stored theme is applied without a
 * flash. Kept dependency-free and wrapped in try/catch: on any failure the page
 * simply stays on the light default.
 */
export const THEME_INIT_SCRIPT = `(function(){var v;try{v=localStorage.getItem('${THEME_KEY}');}catch(e){}var t=v==='dark'||(v!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light';document.documentElement.dataset.theme=t;})();`;
