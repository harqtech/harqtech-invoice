// Dark mode for the signed-in app and the admin area (pages with a sidebar).
// Public pages (landing, pricing, guides, sign-in) always stay light.
// The choice is kept in this browser; with no choice yet, the device setting
// (light or dark) is followed. index.html applies it before the first paint.
import { createContext, useContext } from "react";

export const THEME_KEY = "hq_theme";

/** Paths that can be dark: /app… and /admin…. Keep in step with index.html. */
export const canBeDark = (path) => /^\/(app|admin)(\/|$)/.test(path);

/** "light" | "dark" | null when the person has not chosen yet. */
export function savedTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "dark" || t === "light" ? t : null;
  } catch {
    return null;
  }
}

export const systemTheme = () =>
  window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";

export function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage blocked (private mode): the choice lasts until the tab closes.
  }
}

export const ThemeContext = createContext({ theme: "light", setTheme: () => {} });

/** { theme: "light" | "dark", setTheme(theme) } */
export const useTheme = () => useContext(ThemeContext);
