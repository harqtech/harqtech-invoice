import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { ThemeContext, THEME_KEY, saveTheme, savedTheme } from "../theme.js";

/** Holds the light/dark choice and puts `dark` on <html> for every page. */
export default function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(savedTheme);

  // Before paint, so the page never shows the wrong colours.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  // Another open tab of the site switched: follow it.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === THEME_KEY) setThemeState(savedTheme());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setTheme = useCallback((next) => {
    saveTheme(next);
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Cross-fade the whole page where the browser can; otherwise switch at once.
    if (document.startViewTransition && !calm) {
      document.startViewTransition(() => flushSync(() => setThemeState(next)));
    } else {
      setThemeState(next);
    }
  }, []);

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
