import { Link } from "react-router-dom";
import Logo from "./Logo.jsx";

function Check() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#2EAADC"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}

/**
 * Two-panel layout for the sign in / sign up family of pages.
 * Desktop: navy brand panel on the left, form on the right.
 * Phones: the navy panel becomes a short header above the form.
 *
 * Props: heading, text (left panel copy), mobileText (shorter copy shown
 * instead of text on phones), points (optional check list, desktop only),
 * title, subtitle (form heading), children (the form).
 */
export default function AuthShell({
  heading,
  text,
  mobileText,
  points,
  title,
  subtitle,
  children,
}) {
  return (
    <div className="flex min-h-screen flex-col bg-surface lg:flex-row">
      <section className="flex flex-col gap-5 bg-navy px-6 pb-8 pt-5 text-white sm:px-10 lg:min-h-screen lg:flex-1 lg:basis-0 lg:gap-8 lg:px-16 lg:py-10">
        <Link to="/" className="self-start">
          <Logo className="h-[30px] lg:h-14" />
        </Link>
        <div className="flex max-w-[460px] flex-col gap-4 lg:my-auto lg:gap-7">
          <div className="flex flex-col gap-3 lg:gap-5">
            <h2 className="font-display text-[32px] font-extrabold leading-[1.1] tracking-[-0.02em] lg:text-[44px]">
              {heading}
            </h2>
            {text && (
              <p
                className={`text-[15px] leading-normal text-[#CBD5E1] lg:text-lg lg:leading-[1.55] ${
                  mobileText ? "hidden lg:block" : ""
                }`}
              >
                {text}
              </p>
            )}
            {mobileText && (
              <p className="text-[15px] leading-normal text-[#CBD5E1] lg:hidden">
                {mobileText}
              </p>
            )}
          </div>
          {points?.length > 0 && (
            <ul className="hidden flex-col gap-4 lg:flex">
              {points.map((p) => (
                <li
                  key={p}
                  className="flex items-center gap-3 text-base text-[#E2E8F0]"
                >
                  <Check />
                  {p}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="flex flex-1 items-start justify-center px-6 py-7 sm:px-10 lg:basis-0 lg:items-center lg:px-16 lg:py-10">
        <div className="flex w-full max-w-[420px] flex-col gap-6">
          {(title || subtitle) && (
            <div className="flex flex-col gap-2">
              {title && (
                <h1 className="font-display text-[28px] font-extrabold tracking-[-0.02em] lg:text-[34px]">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="text-base text-ink-muted">{subtitle}</p>
              )}
            </div>
          )}
          {children}
        </div>
      </section>
    </div>
  );
}
