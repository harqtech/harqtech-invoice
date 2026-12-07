// Dark mode for the whole website. Visitors switch it on with the sun / moon
// button on the landing page; the choice is kept in this browser and applies
// to every page. Light until someone turns it on. index.html applies it
// before the first paint (keep the key in step with it).
import { createContext, useContext } from "react";

export const THEME_KEY = "hq_theme";

/** "light" | "dark" */
export function savedTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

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
