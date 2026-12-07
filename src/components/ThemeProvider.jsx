import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { useLocation } from "react-router-dom";
import {
  ThemeContext,
  canBeDark,
  saveTheme,
  savedTheme,
  systemTheme,
} from "../theme.js";

/**
 * Holds the light/dark choice and puts `dark` on <html> while the page is in
 * the app or admin area (see theme.js). Must sit inside the router.
 */
export default function ThemeProvider({ children }) {
  const { pathname } = useLocation();
  const [theme, setThemeState] = useState(() => savedTheme() || systemTheme());

  // No choice saved yet: follow the device when it switches between light and dark.
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq?.addEventListener) return undefined;
    const follow = () => {
      if (!savedTheme()) setThemeState(mq.matches ? "dark" : "light");
    };
    mq.addEventListener("change", follow);
    return () => mq.removeEventListener("change", follow);
  }, []);

  const dark = theme === "dark" && canBeDark(pathname);
  // Before paint, so moving between public pages and the app never flashes.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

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
