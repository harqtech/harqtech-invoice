import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

/** White top bar used by public pages such as Pricing and Templates. */
export default function PublicHeader() {
  const { user } = useAuth();
  const cls = ({ isActive }) =>
    `rounded-lg px-3.5 py-2.5 ${isActive ? "font-semibold text-sky-deep" : ""}`;
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-white px-4 py-4 sm:px-8 lg:px-16">
      <Link to="/">
        <img src="/logo.png" alt="Harqtech Invoice" className="h-11 w-auto" />
      </Link>
      <nav
        className="flex flex-wrap gap-1.5 text-[15px] font-medium text-ink-muted"
        aria-label="Main"
      >
        <NavLink to="/" end className={cls}>
          Home
        </NavLink>
        <NavLink to="/templates" className={cls}>
          Templates
        </NavLink>
        <NavLink to="/pricing" className={cls}>
          Pricing
        </NavLink>
        {user ? (
          <NavLink to="/app" className={cls}>
            Dashboard
          </NavLink>
        ) : (
          <NavLink to="/login" className={cls}>
            Sign in
          </NavLink>
        )}
      </nav>
      <Link to={user ? "/app/invoices/new" : "/create"} className="btn btn-p">
        Create invoice
      </Link>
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
