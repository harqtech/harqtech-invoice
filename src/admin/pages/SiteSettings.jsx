import { useState } from "react";
import { useAuth } from "../../AuthContext.jsx";
import { CURRENCIES } from "../../lib.js";
import { AdminTitle, Toggle } from "../ui.jsx";
import { useNotConnected, usePlans } from "../hooks.jsx";
import { DJANGO } from "../data.js";

function Section({ title, aside, children }) {
  return (
    <section className="panel flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Plan limits and prices, filled from the live plans once they load. */
function PlanFields({ plans }) {
  const num = (v) => (v == null ? "" : String(Number(v)));
  return (
    <div className="grid grid-cols-3 gap-3.5">
      <label className="lbl">
        Free, documents per month
        <input className="in !h-11" type="number" min="0" defaultValue={num(plans.free?.max_invoices_per_month)} />
      </label>
      <label className="lbl">
        Business price per month (USD)
        <input className="in !h-11" type="text" inputMode="decimal" defaultValue={num(plans.business?.price_usd)} />
      </label>
      <label className="lbl">
        Pro price per month (USD)
        <input className="in !h-11" type="text" inputMode="decimal" defaultValue={num(plans.pro?.price_usd)} />
      </label>
      <label className="lbl">
        Business, documents per month
        <input
          className="in !h-11"
          type="number"
          min="0"
          placeholder="Unlimited"
          defaultValue={num(plans.business?.max_invoices_per_month)}
        />
      </label>
      <label className="lbl">
        Yearly discount (%)
        <input className="in !h-11" type="number" min="0" max="100" placeholder="e.g. 20" />
      </label>
      <label className="lbl">
        Paid download price (USD)
        <input className="in !h-11" type="text" inputMode="decimal" placeholder="e.g. 2.00" />
      </label>
    </div>
  );
}

export default function SiteSettings() {
  const { user } = useAuth();
  const plans = usePlans(); // real values from GET /plans/
  const loaded = Object.keys(plans).length > 0;
  const [toggles, setToggles] = useState({ receipts: true, retry: true });
  const [notice, notConnected] = useNotConnected();

  return (
    <>
      <AdminTitle title="Site settings">
        <button type="button" className="btn btn-p" onClick={() => notConnected("Save changes", DJANGO.plans)}>
          Save changes
        </button>
      </AdminTitle>
      {notice}

      <div className="flex max-w-[860px] flex-col gap-5">
        <Section title="Plans and prices">
          <PlanFields key={loaded ? "live" : "empty"} plans={plans} />
          <p className="text-xs text-ink-muted">
            Filled in from your live plans. Change them in{" "}
            <a href={DJANGO.plans} target="_blank" rel="noreferrer" className="font-semibold text-sky-deep underline">
              Django admin, Plans
            </a>{" "}
            until saving here is connected.
          </p>
        </Section>

        <Section title="Payments">
          <div className="grid grid-cols-2 gap-3.5">
            <label className="lbl">
              Payment provider
              <input className="in !h-11" type="text" placeholder="e.g. Paystack" />
            </label>
            <label className="lbl">
              Default currency
              <select className="in !h-11" defaultValue="USD">
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}, {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-col">
            {[
              ["receipts", "Send a receipt email after every payment"],
              ["retry", "Retry failed payments automatically"],
            ].map(([k, label], i) => (
              <div
                key={k}
                className={`flex items-center justify-between gap-4 py-3.5 text-[15px] ${
                  i === 0 ? "border-b border-[#EEF0F4]" : ""
                }`}
              >
                <span>{label}</span>
                <Toggle
                  label={label}
                  hideLabel
                  checked={toggles[k]}
                  onChange={(v) => setToggles((t) => ({ ...t, [k]: v }))}
                />
              </div>
            ))}
          </div>
        </Section>

        <Section title="Brand">
          <div className="flex flex-wrap items-center gap-5">
            <div className="rounded-xl border border-line bg-white px-4 py-2.5">
              <img src="/logo.png" alt="Harqtech Invoice logo" className="h-12 w-auto" />
            </div>
            <button type="button" className="btn" onClick={() => notConnected("Replace logo")}>
              Replace logo
            </button>
          </div>
          <label className="lbl">
            Site name
            <input className="in !h-11" type="text" defaultValue="Harqtech Invoice" />
          </label>
        </Section>

        <Section
          title="Admin team"
          aside={
            <button type="button" className="btn h-10 text-sm" onClick={() => notConnected("Invite admin", DJANGO.users)}>
              Invite admin
            </button>
          }
        >
          <div className="flex items-center justify-between gap-4 text-[15px]">
            <span className="flex flex-col gap-0.5">
              <span className="font-semibold">{user?.full_name || "You"}</span>
              <span className="text-[13px] text-ink-muted">{user?.email}</span>
            </span>
            <span className="chip chip-pro">You</span>
          </div>
          <p className="text-xs text-ink-muted">
            Staff accounts are managed in{" "}
            <a href={DJANGO.users} target="_blank" rel="noreferrer" className="font-semibold text-sky-deep underline">
              Django admin, Users
            </a>
            .
          </p>
        </Section>
      </div>
    </>
  );
}
