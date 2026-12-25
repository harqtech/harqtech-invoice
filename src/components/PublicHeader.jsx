import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { FOOTER_LINKS, SITE } from "../site.js";
import { BurgerIcon, SiteDrawer } from "./MobileDrawer.jsx";

/**
 * White top bar used by public pages such as Pricing and Templates.
 * On phones the links and the Create invoice button move into a side menu.
 */
export default function PublicHeader() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const cls = ({ isActive }) =>
    `relative rounded-lg px-3.5 py-2.5 transition-colors hover:text-ink after:absolute after:inset-x-3.5 after:bottom-1 after:h-0.5 after:origin-left after:rounded-full after:bg-sky-brand after:transition-transform after:duration-300 ${
      isActive ? "font-semibold text-sky-deep after:scale-x-100" : "after:scale-x-0 hover:after:scale-x-100"
    }`;
  const links = [
    ["/", "Home"],
    ["/templates", "Templates"],
    ["/pricing", "Pricing"],
    ["/guides", "Guides"],
    user ? ["/app", "Dashboard"] : ["/login", "Sign in"],
  ];
  const cta = { to: user ? "/app/invoices/new" : "/create", label: "Create invoice" };
  return (
    <header className="flex items-center justify-between gap-4 border-b border-line bg-surface px-4 py-3 sm:px-8 md:py-4 lg:px-16">
      <Link to="/" className="dark:rounded-xl dark:bg-white dark:px-2.5 dark:py-1">
        <img src="/logo.png" alt="Harqtech Invoice" className="h-10 w-auto md:h-11 dark:h-9 dark:md:h-10" />
      </Link>
      <button
        type="button"
        className="grid h-11 w-11 place-items-center rounded-[10px] text-ink hover:bg-app md:hidden"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        aria-controls="public-menu"
        onClick={() => setOpen((o) => !o)}
      >
        <BurgerIcon open={open} />
      </button>
      <div className="hidden flex-1 items-center justify-end gap-3 pl-6 md:flex">
        <nav className="mx-auto flex flex-wrap text-[15px] font-medium text-ink-muted" aria-label="Main">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === "/"} className={cls}>
              {label}
            </NavLink>
          ))}
        </nav>
        <Link to={cta.to} className="btn btn-p">
          {cta.label}
        </Link>
      </div>
      <SiteDrawer
        open={open}
        onClose={() => setOpen(false)}
        id="public-menu"
        hideAt={768}
        links={links}
        cta={cta}
      />
    </header>
  );
}

/** Navy footer used under public pages: product, company and legal links. */
/**
 * Dark footer of every public page, the home page included. Phones: the brand,
 * Product and Company side by side, the Legal links in a row under them, then
 * the copyright. Wider screens: three link columns beside the brand.
 */
export function PublicFooter() {
  return (
    <footer className="mt-auto bg-navy-dark px-5 pb-8 pt-10 text-sm text-slate-300 sm:px-8 lg:px-16">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-9 lg:flex-row lg:justify-between lg:gap-16">
        <div className="flex max-w-[320px] flex-col items-start gap-3">
          <Link to="/" className="rounded-xl bg-white px-3 py-2" aria-label={`${SITE.name} home`}>
            {/* The picture has empty space on its right: show only the logo. */}
            <img src="/logo.png" alt="" className="h-8 w-[108px] object-cover object-left" />
          </Link>
          <p className="leading-relaxed">
            Invoices and receipts for businesses everywhere. Based in {SITE.country}.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 sm:gap-x-14">
          {FOOTER_LINKS.map(([title, links], i) => {
            const last = i === FOOTER_LINKS.length - 1;
            return (
              <nav
                key={title}
                aria-label={title}
                className={`flex min-w-0 items-start gap-1 ${last ? "col-span-2 flex-row flex-wrap gap-x-5 sm:col-span-1 sm:flex-col" : "flex-col"}`}
              >
                <span className={`mb-1.5 font-semibold text-white ${last ? "basis-full sm:basis-auto" : ""}`}>{title}</span>
                {links.map(([to, label]) => (
                  <Link key={to} to={to} className="py-1 hover:text-white hover:underline">
                    {label}
                  </Link>
                ))}
              </nav>
            );
          })}
        </div>
      </div>
      {/* A div, not a p: the home page's styles take the margin off paragraphs. */}
      <div className="mx-auto mt-9 max-w-[1180px] border-t border-white/10 pt-5 text-xs text-slate-400">
        © {new Date().getFullYear()} {SITE.company}. All rights reserved.
      </div>
    </footer>
  );
}
