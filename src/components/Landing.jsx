import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { request } from "../api.js";
import { usdFromNaira } from "../currency.js";
import { ARTICLES } from "../guides/articles.js";
import { FOOTER_LINKS, SITE } from "../site.js";
import { usePageMeta } from "../usePageMeta.js";
import { BurgerIcon, SiteDrawer } from "./MobileDrawer.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import "./Landing.css";

// The plans as the backend (/plans/) has them. Shown until /plans/ answers, so
// the page is right on first paint even while the server wakes up; the live
// list then replaces them, so a plan changed in Django admin shows here too.
const DEFAULT_PLANS = [
  {
    code: "free",
    name: "Free",
    rank: 0,
    price_usd: "0.00",
    price_ngn: "0.00",
    duration_days: 30,
    features: [
      "5 invoices per month",
      "3 free templates",
      "Customer list",
      "Payment tracking",
    ],
  },
  {
    code: "business",
    name: "Business",
    rank: 1,
    price_usd: "9.00",
    price_ngn: "3000.00",
    duration_days: 30,
    features: [
      "Unlimited invoices and receipts",
      "No ads, no branding footer",
      "Customer list",
      "Payment tracking",
      "Business templates",
    ],
  },
  {
    code: "pro",
    name: "Pro",
    rank: 2,
    price_usd: "19.00",
    price_ngn: "7000.00",
    duration_days: 30,
    features: [
      "Everything in Business",
      "All premium templates",
      "Multiple business profiles",
    ],
  },
];

const byRank = (a, b) => (Number(a.rank) || 0) - (Number(b.rank) || 0);

/** Plans are paid in naira through Paystack: "₦9,000", or "₦9,000.50".
 *  Visitors outside Nigeria see about the same in dollars (currency.js). */
const naira = (value) => {
  const n = Number(value) || 0;
  return `₦${n.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

const Price = ({ plan }) => {
  const days = Number(plan.duration_days) || 30;
  return (
    <span className="h price">
      <span className="cur-ngn">{naira(plan.price_ngn)}</span>
      <span className="cur-usd">{usdFromNaira(plan.price_ngn)}</span>
      <span className="per">{days === 30 ? "/month" : `/${days} days`}</span>
    </span>
  );
};

// Card looks from the design: Business has the sky border, Pro the navy button.
const CARD_STYLE = {
  business: { gap: 16, border: "2px solid #2EAADC" },
};
const BUTTON_STYLE = {
  pro: { background: "var(--navy-btn)", borderColor: "var(--navy-btn)", color: "#fff" },
};

function PlanCard({ plan, d = 0 }) {
  const free = !(Number(plan.price_ngn) > 0 || Number(plan.price_usd) > 0);
  const features = Array.isArray(plan.features) ? plan.features : [];
  return (
    <div className="card" data-reveal="" style={{ ...(CARD_STYLE[plan.code] || { gap: 16 }), "--d": d }}>
      <h3>{plan.name}</h3>
      <Price plan={plan} />
      {/* Bullets take the spare height so the buttons line up across cards. */}
      <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
        {features.map((f) => (
          <div key={f} className="chk">
            {f}
          </div>
        ))}
      </div>
      <Link
        to={free ? "/create" : "/pricing"}
        className={`btn${plan.code === "business" ? " btn-p" : ""}`}
        style={{ height: 48, marginTop: 8, ...BUTTON_STYLE[plan.code] }}
      >
        {free ? "Start free" : `Get ${plan.name}`}
      </Link>
    </div>
  );
}

const Ico = ({ children }) => (
  <svg
    width="32"
    height="32"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="text-sky-deep"
  >
    {children}
  </svg>
);
const NAV = [
  ["#how", "How it works"],
  ["#templates", "Templates"],
  ["#features", "Features"],
  ["/pricing", "Pricing"],
  ["/guides", "Guides"],
  ["/login", "Sign in"],
];

const Logo = ({ h }) => (
  <span className="pill">
    <img src="/logo.png" alt="Harqtech Invoice" style={{ height: h }} />
  </span>
);

export default function Landing() {
  usePageMeta(null, SITE.description, "/");
  const [menuOpen, setMenuOpen] = useState(false);
  const [plans, setPlans] = useState(DEFAULT_PLANS);

  useEffect(() => {
    let live = true;
    request("/plans/", { auth: false })
      .then((res) => {
        const list = (Array.isArray(res) ? res : res?.results || []).filter(
          (p) => p && p.code,
        );
        if (live && list.length) setPlans([...list].sort(byRank));
      })
      .catch(() => {
        // Server asleep or offline: keep showing the built-in plans.
      });
    return () => {
      live = false;
    };
  }, []);

  return (
    <div className="lp">
      <section className="hero">
        <header className="wrap top">
          <Link to="/">
            <Logo h={44} />
          </Link>
          <div className="topR">
            <nav aria-label="Main">
              {NAV.map(([to, label]) =>
                to.startsWith("#") ? (
                  <a key={to} href={to}>
                    {label}
                  </a>
                ) : (
                  <Link key={to} to={to}>
                    {label}
                  </Link>
                ),
              )}
            </nav>
            <ThemeToggle />
            <Link
              to="/create"
              className="btn btn-p cta"
              style={{ height: 44, padding: "0 20px", fontSize: 15 }}
            >
              Create invoice
            </Link>
            <button
              type="button"
              className="menuBtn"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="landing-menu"
              onClick={() => setMenuOpen((o) => !o)}
            >
              <BurgerIcon open={menuOpen} />
            </button>
          </div>
        </header>
        <SiteDrawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          id="landing-menu"
          hideAt={561}
          links={NAV}
          cta={{ to: "/create", label: "Create invoice" }}
        />

        <div className="wrap heroBody">
          <div className="heroL">
            <span className="tag">Invoices and receipts, free to start</span>
            <h1 className="h">Create Professional Invoices in Seconds</h1>
            <p className="lead">
              Fill in your details and watch the invoice take shape as you type.
              Create a free account to download a clean PDF.
            </p>
            <div className="row">
              <Link to="/create" className="btn btn-p">
                Create Invoice
              </Link>
              <a href="#how" className="btn btn-o">
                See how it works
              </a>
            </div>
            <span className="note">
              Any currency. Works on phone and desktop.
            </span>
          </div>
          <div className="heroR">
            <div className="inv">
              <div className="between" style={{ alignItems: "center" }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 9,
                    background: "#0369A1",
                  }}
                />
                <span
                  className="h"
                  style={{ fontWeight: 800, fontSize: 22, color: "#0369A1" }}
                >
                  INVOICE
                </span>
              </div>
              <div
                className="between"
                style={{ fontSize: 12, color: "#475467" }}
              >
                <div className="col" style={{ gap: 3 }}>
                  <span
                    style={{ fontWeight: 600, color: "#101828", fontSize: 14 }}
                  >
                    Customer Name
                  </span>
                  <span>customer@email.com</span>
                </div>
                <div className="col" style={{ gap: 3, textAlign: "right" }}>
                  <span>INV-0001</span>
                  <span>Due Dec 3, 2026</span>
                </div>
              </div>
              <div className="col" style={{ fontSize: 13 }}>
                <div
                  className="between"
                  style={{
                    padding: "10px 0",
                    borderBottom: "1px solid #E4E7EC",
                  }}
                >
                  <span>Website design</span>
                  <b style={{ fontWeight: 600 }}>$1,200.00</b>
                </div>
                <div
                  className="between"
                  style={{
                    padding: "10px 0",
                    borderBottom: "1px solid #E4E7EC",
                  }}
                >
                  <span>Hosting, 12 months</span>
                  <b style={{ fontWeight: 600 }}>$240.00</b>
                </div>
              </div>
              <div className="between" style={{ alignItems: "baseline" }}>
                <b>Total due</b>
                <span
                  className="h"
                  style={{ fontSize: 26, fontWeight: 800, color: "#0369A1" }}
                >
                  $1,548.00
                </span>
              </div>
              {/* The sample invoice builds itself, then gets stamped PAID. */}
              <span className="stamp" aria-hidden="true">
                Paid
              </span>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="s">
        <div className="wrap stack">
          <div className="head" data-reveal="">
            <h2 className="h">How it works</h2>
            <p className="sub">Three steps from blank page to paid.</p>
          </div>
          <div className="g3">
            {[
              [
                "1",
                "Add your details",
                "Enter your business, your customer and the items you are billing for.",
              ],
              [
                "2",
                "Preview as you type",
                "The invoice updates live on the right, with totals, tax and discounts worked out for you.",
              ],
              [
                "3",
                "Download or print",
                "Sign up free, then get a clean PDF, print it, or save a draft to finish later.",
              ],
            ].map(([n, t, d]) => (
              <div className="card" key={n} data-reveal="" style={{ "--d": Number(n) * 120 }}>
                <div className="step">{n}</div>
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="templates"
        className="s"
        style={{ background: "rgb(var(--c-sky-soft))", padding: "80px 0" }}
      >
        <div className="wrap stack">
          <div
            className="between"
            data-reveal=""
            style={{ flexWrap: "wrap", alignItems: "flex-end", gap: 16 }}
          >
            <div className="col" style={{ gap: 10 }}>
              <h2 className="h">Templates for every business</h2>
              <p className="sub">
                Start free, unlock premium designs when you grow.
              </p>
            </div>
            <Link
              to="/templates"
              className="btn"
              style={{ height: 48, borderColor: "rgb(var(--c-navy-ink))", color: "rgb(var(--c-navy-ink))" }}
            >
              Browse all templates
            </Link>
          </div>
          <div className="g4">
            <div className="tile" data-reveal="zoom" style={{ "--d": 0 }}>
              <div className="tpl">
                <div className="between">
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 7,
                      background: "#0369A1",
                    }}
                  />
                  <div
                    style={{
                      width: 60,
                      height: 12,
                      borderRadius: 4,
                      background: "#0369A1",
                    }}
                  />
                </div>
                <div style={{ height: 2, background: "#0369A1" }} />
                <div className="bar" />
                <div className="bar" />
                <div className="bar" style={{ width: "80%" }} />
              </div>
              <div className="tname">
                <b>Modern</b>
                <span className="badge free">Free</span>
              </div>
            </div>
            <div className="tile" data-reveal="zoom" style={{ "--d": 110 }}>
              <div className="tpl">
                <div
                  style={{
                    width: 80,
                    height: 10,
                    borderRadius: 4,
                    background: "#101828",
                  }}
                />
                <div style={{ height: 1, background: "#101828" }} />
                <div className="bar" />
                <div className="bar" style={{ width: "70%" }} />
                <div className="bar" style={{ width: "85%" }} />
              </div>
              <div className="tname">
                <b>Minimal</b>
                <span className="badge free">Free</span>
              </div>
            </div>
            <div className="tile" data-reveal="zoom" style={{ "--d": 220 }}>
              <div
                className="tpl"
                style={{ padding: 0, overflow: "hidden", gap: 0 }}
              >
                <div style={{ height: 48, background: "#1F1A6B" }} />
                <div className="col" style={{ padding: 16, gap: 10 }}>
                  <div className="bar" />
                  <div className="bar" />
                  <div className="bar" style={{ width: "80%" }} />
                </div>
              </div>
              <div className="tname">
                <b>Professional</b>
                <span className="badge free">Free</span>
              </div>
            </div>
            <div className="tile" data-reveal="zoom" style={{ "--d": 330 }}>
              <div className="tpl" style={{ borderLeft: "10px solid #2EAADC" }}>
                <div
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 999,
                    background: "#2EAADC",
                  }}
                />
                <div style={{ display: "flex", gap: 8 }}>
                  <div
                    style={{
                      flex: 1,
                      height: 40,
                      borderRadius: 10,
                      background: "#E0F2FE",
                    }}
                  />
                  <div
                    style={{
                      flex: 1,
                      height: 40,
                      borderRadius: 10,
                      background: "#BAE6FD",
                    }}
                  />
                </div>
                <div className="bar" />
                <div className="bar" style={{ width: "80%" }} />
              </div>
              <div className="tname">
                <b>Creative</b>
                <span className="badge pro">Pro</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="s" style={{ padding: "88px 0" }}>
        <div className="wrap stack">
          <div className="head" data-reveal="">
            <h2 className="h">Everything you need to get paid</h2>
          </div>
          <div className="g3">
            <div className="card feat" data-reveal="" style={{ gap: 12, "--d": 0 }}>
              <Ico>
                <path d="M6 3h9l4 4v14H6z" />
                <path d="M9 12h7M9 16h5" />
              </Ico>
              <h3>Invoices and receipts</h3>
              <p>
                Switch between a full invoice and a quick receipt in one click.
              </p>
            </div>
            <div className="card feat" data-reveal="" style={{ gap: 12, "--d": 110 }}>
              <Ico>
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
              </Ico>
              <h3>Any currency</h3>
              <p>
                Bill customers anywhere in dollars, euros, naira, rand and more.
              </p>
            </div>
            <div className="card feat" data-reveal="" style={{ gap: 12, "--d": 220 }}>
              <Ico>
                <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
              </Ico>
              <h3>Your logo and brand</h3>
              <p>
                Upload your logo and pick a template that matches your business.
              </p>
            </div>
            <div className="card feat" data-reveal="" style={{ gap: 12, "--d": 0 }}>
              <Ico>
                <path d="M5 12l5 5 9-10" />
              </Ico>
              <h3>Track payment status</h3>
              <p>
                See what is paid, pending or overdue at a glance on your
                dashboard.
              </p>
            </div>
            <div className="card feat" data-reveal="" style={{ gap: 12, "--d": 110 }}>
              <Ico>
                <circle cx="9" cy="8" r="3.5" />
                <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" />
              </Ico>
              <h3>Saved customers</h3>
              <p>
                Reuse customer details and see everything you have billed them.
              </p>
            </div>
            <div className="card feat" data-reveal="" style={{ gap: 12, "--d": 220 }}>
              <Ico>
                <rect x="7" y="2" width="10" height="20" rx="2" />
                <path d="M11 18h2" />
              </Ico>
              <h3>Works on your phone</h3>
              <p>Create and send an invoice right after the job is done.</p>
            </div>
          </div>
        </div>
      </section>

      <section
        id="pricing"
        className="s"
        style={{ background: "rgb(var(--c-band))", padding: "80px 0" }}
      >
        <div className="wrap stack">
          <div className="head" data-reveal="">
            <h2 className="h">Simple pricing</h2>
            <p className="sub">
              Start free and upgrade when you are ready.
              <span className="cur-usd">
                {" "}
                Dollar prices are approximate: plans are charged in naira.
              </span>
            </p>
          </div>
          <div className="g3">
            {plans.map((plan, i) => (
              <PlanCard key={plan.code} plan={plan} d={i * 120} />
            ))}
          </div>
        </div>
      </section>

      <section id="guides" className="s" style={{ padding: "80px 0" }}>
        <div className="wrap stack">
          <div className="head" data-reveal="">
            <h2 className="h">Guides for businesses of every size</h2>
            <p className="sub">
              Plain-language help with invoices, payment terms and tax.
            </p>
          </div>
          <div className="g3">
            {ARTICLES.slice(0, 3).map((a, i) => (
              <Link
                key={a.slug}
                to={`/guides/${a.slug}`}
                className="card"
                data-reveal=""
                style={{ gap: 10, color: "inherit", textDecoration: "none", "--d": i * 120 }}
              >
                <h3>{a.title}</h3>
                <p>{a.description}</p>
                <span style={{ marginTop: "auto", fontWeight: 600, color: "rgb(var(--c-sky-deep))" }}>
                  Read the guide →
                </span>
              </Link>
            ))}
          </div>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <Link to="/guides" className="btn" style={{ height: 48 }}>
              See all guides
            </Link>
          </div>
        </div>
      </section>

      <section className="ctaBand">
        <div
          className="wrap col"
          data-reveal="zoom"
          style={{ alignItems: "center", gap: 20, textAlign: "center" }}
        >
          <h2 className="h">Ready to send your first invoice?</h2>
          <Link to="/create" className="btn btn-p">
            Create Invoice
          </Link>
        </div>
      </section>

      <footer>
        <div className="wrap between" style={{ flexWrap: "wrap", gap: 32 }}>
          <div className="col" style={{ gap: 10, maxWidth: 320 }}>
            <Logo h={36} />
            <span style={{ fontSize: 14, lineHeight: 1.5 }}>
              Invoices and receipts for businesses everywhere. Based in{" "}
              {SITE.country}.
            </span>
            <span style={{ fontSize: 13, color: "#94a3b8" }}>
              © {new Date().getFullYear()} {SITE.company}. All rights reserved.
            </span>
          </div>
          <div className="cols">
            {FOOTER_LINKS.map(([title, links]) => (
              <div key={title}>
                <span>{title}</span>
                {links.map(([to, label]) => (
                  <Link key={to} to={to}>
                    {label}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
