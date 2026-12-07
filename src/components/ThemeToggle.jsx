import { useTheme } from "../theme.js";
import { IconMoon, IconSun } from "./icons.jsx";

/**
 * Sun / moon switch in the landing page header (styles: .themeBtn in
 * Landing.css). Turning it on makes the whole website dark.
 */
export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="themeBtn"
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <IconMoon size={20} className={dark ? "" : "off"} />
      <IconSun size={20} className={dark ? "off" : ""} />
    </button>
  );
}
