import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { IconClose, IconMenu } from "./icons.jsx";

/**
 * White top bar used by public pages such as Pricing and Templates.
 * On phones the links and the Create invoice button fold into a menu.
 */
export default function PublicHeader() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const cls = ({ isActive }) =>
    `rounded-lg px-3.5 py-2.5 max-md:py-3 max-md:text-base ${isActive ? "font-semibold text-sky-deep" : ""}`;
  const close = () => setOpen(false);
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-white px-4 py-3 sm:px-8 md:py-4 lg:px-16">
      <Link to="/">
        <img src="/logo.png" alt="Harqtech Invoice" className="h-10 w-auto md:h-11" />
      </Link>
      <button
        type="button"
        className="grid h-11 w-11 place-items-center rounded-[10px] text-ink hover:bg-app md:hidden"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="public-menu"
        onClick={() => setOpen((o) => !o)}
      >
        <span
          className={`grid place-items-center transition-transform duration-300 ease-out motion-reduce:transition-none ${
            open ? "rotate-90" : "rotate-0"
          }`}
        >
          {open ? <IconClose size={24} /> : <IconMenu size={24} />}
        </span>
      </button>
      <div
        id="public-menu"
        className={`${open ? "flex max-md:animate-menu-in motion-reduce:animate-none" : "hidden"} w-full flex-col gap-3 pb-2 md:flex md:w-auto md:flex-1 md:flex-row md:items-center md:justify-end md:pb-0 md:pl-6`}
      >
        <nav
          className="flex flex-col gap-1.5 text-[15px] font-medium text-ink-muted md:mx-auto md:flex-row md:flex-wrap"
          aria-label="Main"
        >
          <NavLink to="/" end className={cls} onClick={close}>
            Home
          </NavLink>
          <NavLink to="/templates" className={cls} onClick={close}>
            Templates
          </NavLink>
          <NavLink to="/pricing" className={cls} onClick={close}>
            Pricing
          </NavLink>
          {user ? (
            <NavLink to="/app" className={cls} onClick={close}>
              Dashboard
            </NavLink>
          ) : (
            <NavLink to="/login" className={cls} onClick={close}>
              Sign in
            </NavLink>
          )}
        </nav>
        <Link
          to={user ? "/app/invoices/new" : "/create"}
          className="btn btn-p max-md:h-12"
          onClick={close}
        >
          Create invoice
        </Link>
      </div>
    </header>
  );
}

/** Navy footer strip used under public pages. */
export function PublicFooter() {
  return (
    <footer className="mt-auto flex flex-wrap justify-between gap-3 bg-navy px-4 py-7 text-sm text-slate-300 sm:px-8 lg:px-16">
      <span className="font-semibold text-white">Harqtech Invoice</span>
      <span>Invoices and receipts for businesses everywhere</span>
    </footer>
  );
}
