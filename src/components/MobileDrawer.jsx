import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink } from "react-router-dom";
import { SITE } from "../site.js";

/** Three lines that fold into an ✕ when `open` (animated, see .burger in index.css). */
export function BurgerIcon({ open }) {
  return (
    <span className={`burger${open ? " is-open" : ""}`} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

/**
 * Phone menu that glides in from the right over a dimmed, blurred page, with
 * its items following one after another. It glides out again on close.
 * Escape, the backdrop or the ✕ close it; the page behind does not scroll.
 *
 * Give each item className="drawer-item" and style={{ "--i": index }} for the
 * cascade. `hideAt`: the screen width (px) where the menu button disappears;
 * widening the window past it closes the menu.
 */
export default function MobileDrawer({ open, onClose, id, label = "Menu", hideAt = 768, tone = "light", children }) {
  const panel = useRef(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && close.current();
    const onResize = () => window.innerWidth >= hideAt && close.current();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    // Move focus into the menu once it has slid in.
    const t = setTimeout(() => panel.current?.querySelector("a, button")?.focus({ preventScroll: true }), 420);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      clearTimeout(t);
    };
  }, [open, hideAt]);

  // While the build saves pages as HTML there is no page body to attach to;
  // the menu is closed then anyway.
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className={`drawer drawer-${tone}${open ? " is-open" : ""}`} inert={!open}>
      <div className="drawer-backdrop" onClick={onClose} aria-hidden="true" />
      <div ref={panel} id={id} className="drawer-panel" role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/**
 * The public site's phone menu: logo, links, the main button and a contact
 * line. links: [[to, label]]; a "#section" link scrolls on the same page.
 */
export function SiteDrawer({ open, onClose, id, hideAt, links, cta }) {
  const item = (i) => ({ className: "drawer-item", style: { "--i": i } });
  return (
    <MobileDrawer open={open} onClose={onClose} id={id} hideAt={hideAt} label="Main menu">
      <div className="flex items-center justify-between pb-3">
        <Link
          to="/"
          onClick={onClose}
          {...item(0)}
          className="drawer-item dark:rounded-xl dark:bg-white dark:px-2.5 dark:py-1"
        >
          <img src="/logo.png" alt="Harqtech Invoice" className="h-9 w-auto dark:h-8" />
        </Link>
        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-[10px] text-ink hover:bg-app"
          aria-label="Close menu"
          onClick={onClose}
        >
          <BurgerIcon open={open} />
        </button>
      </div>
      <nav aria-label="Main" className="flex flex-col pt-2">
        {links.map(([to, label], i) =>
          to.startsWith("#") ? (
            <a key={to} href={to} onClick={onClose} className="drawer-link drawer-item" style={{ "--i": i + 1 }}>
              {label}
            </a>
          ) : (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={onClose}
              className={({ isActive }) => `drawer-link drawer-item${isActive ? " is-active" : ""}`}
              style={{ "--i": i + 1 }}
            >
              {label}
            </NavLink>
          ),
        )}
      </nav>
      <div {...item(links.length + 1)}>
        <Link to={cta.to} onClick={onClose} className="btn btn-p btn-lg mt-7 w-full">
          {cta.label}
        </Link>
      </div>
      <p className="drawer-item mt-auto pt-10 text-sm leading-relaxed text-ink-muted" style={{ "--i": links.length + 2 }}>
        Questions? Write to{" "}
        <a href={`mailto:${SITE.email}`} className="font-semibold text-sky-deep underline-offset-2 hover:underline">
          {SITE.email}
        </a>
      </p>
    </MobileDrawer>
  );
}
