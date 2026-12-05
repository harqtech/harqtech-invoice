import { useState } from "react";
import { IconEye, IconEyeOff } from "./icons.jsx";

/**
 * Password box with an eye button: tap it to see what you typed, tap again
 * to hide it. Takes the same props as <input> (type is managed here).
 */
export default function PasswordInput({ className = "in", ...props }) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative block">
      <input
        {...props}
        type={shown ? "text" : "password"}
        className={`${className} w-full pr-12`}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
      />
      <button
        type="button"
        className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-[10px] text-ink-muted transition-colors hover:text-ink focus-visible:text-ink"
        aria-label={shown ? "Hide password" : "Show password"}
        title={shown ? "Hide password" : "Show password"}
        aria-pressed={shown}
        // Keep the cursor in the box when the eye is clicked with a mouse.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setShown((s) => !s)}
      >
        {shown ? <IconEyeOff /> : <IconEye />}
      </button>
    </span>
  );
}
