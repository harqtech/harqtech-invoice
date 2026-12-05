import { useState } from "react";
import { Loading, Notice } from "../../components/ui.jsx";
import { AdminProblem, AdminTitle, Toggle } from "../ui.jsx";
import { adminCall, useAction, useAdmin, useRole } from "../hooks.jsx";
import { fmtMoney, listOf } from "../data.js";

const LIMITS = [
  ["max_invoices_per_month", "Invoices a month"],
  ["max_receipts_per_month", "Receipts a month"],
  ["max_businesses", "Business profiles"],
];
const FLAGS = [
  ["can_manage_customers", "Customer list"],
  ["can_track_payments", "Payment tracking"],
  ["show_ads", "Shows ads"],
  ["show_branding_footer", "Harqtech footer on documents"],
];

/** Form values (all strings / booleans) from a plan. */
const toForm = (p) => ({
  name: p.name ?? "",
  price_ngn: p.price_ngn == null ? "" : String(Number(p.price_ngn)),
  price_usd: p.price_usd == null ? "" : String(Number(p.price_usd)),
  duration_days: p.duration_days == null ? "" : String(p.duration_days),
  ...Object.fromEntries(LIMITS.map(([k]) => [k, p[k] == null ? "" : String(p[k])])),
  ...Object.fromEntries(FLAGS.map(([k]) => [k, Boolean(p[k])])),
  features: (Array.isArray(p.features) ? p.features : []).join("\n"),
  is_active: p.is_active !== false,
});

/** The API body: only fields that changed, in the API's types. */
function changes(form, p) {
  const before = toForm(p);
  const out = {};
  for (const k of Object.keys(form)) {
    if (form[k] === before[k]) continue;
    if (k === "features") out.features = form.features.split("\n").map((s) => s.trim()).filter(Boolean);
    else if (k === "price_ngn" || k === "price_usd") out[k] = form[k] === "" ? "0" : Number(form[k]).toFixed(2);
    else if (k === "duration_days") out[k] = Number(form[k]);
    else if (LIMITS.some(([x]) => x === k)) out[k] = form[k] === "" ? null : Number(form[k]); // empty = unlimited
    else out[k] = form[k];
  }
  return out;
}

function PlanCard({ plan, superuser, onSaved }) {
  const [form, setForm] = useState(() => toForm(plan));
  const act = useAction();
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const code = String(plan.code || "").toLowerCase();
  const isFree = code === "free";
  const ro = !superuser;
  const diff = changes(form, plan);
  const dirty = Object.keys(diff).length > 0;

  const save = () =>
    act.run("save", async () => {
      await adminCall(`/plans/${plan.id ?? plan.code}/`, { method: "PATCH", body: diff });
      onSaved();
      return `${plan.name} saved.`;
    });

  const input = (k, label, props = {}) => (
    <label className="lbl" key={k}>
      {label}
      <input
        className="in !h-11"
        value={form[k]}
        readOnly={ro || props.locked}
        disabled={props.locked}
        onChange={(e) => set(k)(e.target.value)}
        {...props.attrs}
      />
    </label>
  );

  return (
    <section className={`panel flex min-w-0 flex-col gap-4 ${form.is_active ? "" : "opacity-80"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="flex items-center gap-2">
            <h2 className="truncate text-xl font-bold">{plan.name}</h2>
            {String(plan.name || "").toLowerCase() !== code && <span className="font-mono text-xs text-ink-muted">{code}</span>}
          </span>
          <span className="text-sm text-ink-muted">
            {isFree ? "Free" : `${fmtMoney(plan.price_ngn, "NGN")} / ${fmtMoney(plan.price_usd, "USD")}`} for {plan.duration_days ?? 30} days
          </span>
        </div>
        <Toggle
          label={form.is_active ? "Live" : "Off"}
          checked={form.is_active}
          onChange={set("is_active")}
          disabled={ro || isFree}
        />
      </div>

      {input("name", "Name", { attrs: { type: "text" } })}
      <div className="grid grid-cols-2 gap-3">
        {input("price_ngn", "Price (NGN)", { locked: isFree, attrs: { type: "text", inputMode: "decimal" } })}
        {input("price_usd", "Price (USD)", { locked: isFree, attrs: { type: "text", inputMode: "decimal" } })}
      </div>
      {input("duration_days", "Days per payment", { attrs: { type: "number", min: 1 } })}
      <div className="grid grid-cols-2 gap-3">
        {LIMITS.map(([k, label]) => input(k, label, { attrs: { type: "number", min: 0, placeholder: "Unlimited" } }))}
      </div>
      <div className="flex flex-col gap-2.5">
        {FLAGS.map(([k, label]) => (
          <div key={k} className="flex items-center justify-between gap-3 text-sm">
            <span>{label}</span>
            <Toggle label={label} hideLabel checked={form[k]} onChange={set(k)} disabled={ro} />
          </div>
        ))}
      </div>
      <label className="lbl">
        Features (one per line, shown on Pricing)
        <textarea
          className="in !h-auto py-2.5"
          rows={Math.max(4, form.features.split("\n").length + 1)}
          value={form.features}
          readOnly={ro}
          onChange={(e) => set("features")(e.target.value)}
        />
      </label>

      <Notice>{act.ok}</Notice>
      <AdminProblem error={act.error} />
      {superuser && (
        <div className="flex gap-2.5">
          <button type="button" className="btn btn-p flex-1" disabled={!dirty || Boolean(act.busy)} onClick={save}>
            {act.busy ? "Saving…" : "Save changes"}
          </button>
          {dirty && (
            <button type="button" className="btn" onClick={() => setForm(toForm(plan))}>
              Undo
            </button>
          )}
        </div>
      )}
      {isFree && superuser && (
        <p className="text-xs text-ink-muted">The Free plan always stays free and live.</p>
      )}
    </section>
  );
}

export default function Plans() {
  const { superuser } = useRole();
  const [tick, setTick] = useState(0);
  const { data, error, loading, missing } = useAdmin("/plans/", undefined, tick);
  const plans = listOf(data).slice().sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));

  return (
    <>
      <AdminTitle
        title="Plans"
        subtitle={
          superuser
            ? "Prices, limits and features. Changes show on the Pricing page straight away."
            : "Prices, limits and features. Only a superuser can change them."
        }
      />
      <AdminProblem missing={missing} error={error} />
      {loading && !data ? (
        <Loading label="Loading plans…" />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5">
          {plans.map((p) => (
            <PlanCard
              key={p.id ?? p.code}
              plan={p}
              superuser={superuser}
              onSaved={() => setTick((t) => t + 1)}
            />
          ))}
        </div>
      )}
    </>
  );
}
