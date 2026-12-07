import { useTheme } from "../theme.js";
import { IconMoon, IconSun } from "./icons.jsx";

/** Sidebar row: "Dark mode" with an on/off switch. */
export default function ThemeToggle({ className = "" }) {
  const { theme, setTheme } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className={`flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-[15px] font-medium text-ink-muted transition-colors hover:bg-app ${className}`}
    >
      <span className="relative grid h-5 w-5 place-items-center" aria-hidden="true">
        <IconSun
          className={`absolute transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            dark ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100"
          }`}
        />
        <IconMoon
          className={`absolute transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            dark ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0"
          }`}
        />
      </span>
      <span className="flex-1 text-left">Dark mode</span>
      <span
        aria-hidden="true"
        className={`relative h-6 w-10 shrink-0 rounded-full transition-colors duration-300 motion-reduce:transition-none ${
          dark ? "bg-sky-brand" : "bg-line-strong"
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.3)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            dark ? "translate-x-4" : "translate-x-0"
          }`}
        />
      </span>
    </button>
  );
}
