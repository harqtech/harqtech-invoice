import { Link } from "react-router-dom";
import Logo from "../components/Logo.jsx";

const steps = [
  [
    "Add your details",
    "Your business, your customer and what you are billing for.",
  ],
  ["Preview as you type", "Totals, tax and discounts are worked out for you."],
  ["Download or print", "Get a clean PDF or save a draft for later."],
];

const features = [
  ["Any currency", "Bill customers anywhere in the world."],
  ["Your logo and brand", "Upload your logo and choose a template."],
  ["Track payment status", "See what is paid, pending or overdue."],
  ["Invoices and receipts", "One app for both documents."],
];

const plans = [
  {
    name: "Free",
    blurb: "For trying it out.",
    items: [
      "5 invoices per month",
      "5 receipts per month",
      "Free templates",
      "Made with Harq Invoice footer",
    ],
  },
  {
    name: "Business",
    blurb: "For freelancers and small shops.",
    items: [
      "Unlimited invoices and receipts",
      "Business templates",
      "No footer, no ads",
    ],
    popular: true,
  },
  {
    name: "Pro",
    blurb: "For growing teams and agencies.",
    items: [
      "Everything in Business",
      "Up to 5 business profiles",
      "All templates",
    ],
  },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <section className="bg-navy text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Logo />
          <nav className="flex items-center gap-4 text-sm font-semibold">
            <a
              href="#how"
              className="hidden text-slate-300 hover:text-white md:inline"
            >
              How it works
            </a>
            <a
              href="#pricing"
              className="hidden text-slate-300 hover:text-white md:inline"
            >
              Pricing
            </a>
            <Link to="/login" className="underline">
              Sign in
            </Link>
            <Link to="/register" className="btn-primary !py-2">
              Sign up
            </Link>
          </nav>
        </header>

        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-10 lg:grid-cols-2">
          <div>
            <span className="inline-block rounded-full border border-sky-brand px-3 py-1 text-xs font-semibold text-sky-brand">
              Invoices and receipts, free to start
            </span>
            <h1 className="mt-5 font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Create Professional Invoices in Seconds
            </h1>
            <p className="mt-4 max-w-lg text-lg text-slate-300">
              Fill in your details, watch the invoice take shape, and download a
              clean PDF.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/create" className="btn-primary">
                Create Invoice
              </Link>
              <a
                href="#how"
                className="inline-flex items-center justify-center rounded-xl border border-slate-400 px-5 py-3 font-semibold hover:bg-white/10"
              >
                See how it works
              </a>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-6 text-ink shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="h-8 w-8 rounded-lg bg-sky-deep" />
              <p className="font-display text-lg font-extrabold text-sky-deep">
                INVOICE
              </p>
            </div>
            <div className="mt-5 flex justify-between border-b border-line py-2 text-sm">
              <span>Website design</span>
              <b>$1,200.00</b>
            </div>
            <div className="flex justify-between border-b border-line py-2 text-sm">
              <span>Hosting, 12 months</span>
              <b>$240.00</b>
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <b>Total due</b>
              <span className="font-display text-2xl font-extrabold text-sky-deep">
                $1,548.00
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="font-display text-3xl font-extrabold">How it works</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {steps.map(([t, d], i) => (
            <div key={t} className="rounded-2xl border border-line p-5">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-sky-brand font-display font-extrabold text-navy">
                {i + 1}
              </span>
              <h3 className="mt-4 font-bold">{t}</h3>
              <p className="mt-1 text-sm text-ink-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="bg-sky-soft">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="font-display text-3xl font-extrabold">
            Everything you need
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(([t, d]) => (
              <div
                key={t}
                className="rounded-2xl border border-line bg-white p-5"
              >
                <h3 className="font-bold">{t}</h3>
                <p className="mt-1 text-sm text-ink-muted">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="font-display text-3xl font-extrabold">Simple pricing</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {plans.map((p) => (
            <div
              key={p.name}
              className={`rounded-2xl bg-white p-6 ${p.popular ? "border-2 border-sky-brand" : "border border-line"}`}
            >
              {p.popular && (
                <span className="mb-2 inline-block rounded-full bg-navy px-3 py-1 text-xs font-semibold text-white">
                  Most popular
                </span>
              )}
              <h3 className="text-xl font-bold">{p.name}</h3>
              <p className="text-sm text-ink-muted">{p.blurb}</p>
              <ul className="mt-4 space-y-2 text-sm">
                {p.items.map((i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-sky-deep">✓</span>
                    {i}
                  </li>
                ))}
              </ul>
              <Link
                to="/register"
                className={`mt-6 w-full ${p.popular ? "btn-primary" : "btn-outline"}`}
              >
                Get {p.name}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-navy py-16 text-center text-white">
        <h2 className="mx-auto max-w-xl px-5 font-display text-3xl font-extrabold">
          Ready to send your first invoice?
        </h2>
        <Link to="/create" className="btn-primary mt-6">
          Create Invoice
        </Link>
      </section>

      <footer className="bg-navy-dark py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 text-sm text-slate-300">
          <Logo className="h-7" />
          <div className="flex gap-5">
            <a href="#pricing">Pricing</a>
            <a href="#how">How it works</a>
            <Link to="/login">Sign in</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
