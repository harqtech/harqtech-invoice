
/** Page title, optional "Sample data" chip and subtitle, actions on the right. */
export function AdminTitle({ title, sample, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-[30px] font-extrabold tracking-tight">
            {title}
          </h1>
          {sample && (
            <span
              className="chip chip-draft"
              title="The API has no admin endpoints yet, so this page shows sample numbers."
            >
              Sample data
            </span>
          )}
        </div>
        {subtitle && <p className="text-[15px] text-ink-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
    </div>
  );
}

export function StatCard({ label, value, note, up, danger }) {
  return (
    <div className="panel flex flex-col gap-2">
      <span className="cap">{label}</span>
      <span
        className={`font-display text-[32px] font-extrabold leading-tight tracking-tight ${
          danger ? "text-[#A4201A]" : ""
        }`}
      >
        {value}
      </span>
      {note && (
        <span
          className={`text-[13px] ${up ? "font-semibold text-[#0B6B33]" : "text-ink-muted"}`}
        >
          {note}
        </span>
      )}
    </div>
  );
}

const PLAN_CHIP = {
  free: ["chip-draft", "Free"],
  business: ["chip-biz", "Business"],
  pro: ["chip-pro", "Pro"],
};
export function PlanChip({ plan, small }) {
  const key = String(plan || "").toLowerCase();
  const [cls, label] = PLAN_CHIP[key] || ["chip-draft", plan || "—"];
  return (
    <span className={`chip ${cls} ${small ? "!px-2 !py-0.5 !text-[11px]" : ""}`}>
      {label}
    </span>
  );
}

const STATE_CHIP = {
  active: ["chip-paid", "Active"],
  paid: ["chip-paid", "Paid"],
  payment_failed: ["chip-pend", "Payment failed"],
  past_due: ["chip-over", "Past due"],
  failed: ["chip-over", "Failed"],
  suspended: ["chip-over", "Suspended"],
  cancelled: ["chip-draft", "Cancelled"],
  refunded: ["chip-pend", "Refunded"],
  success: ["chip-paid", "Paid"],
  pending: ["chip-pend", "Pending"],
  new: ["chip-over", "New"],
  open: ["chip-pend", "Open"],
  waiting: ["chip-biz", "Waiting"],
  closed: ["chip-draft", "Closed"],
};
export function StateChip({ state }) {
  const [cls, label] = STATE_CHIP[state] || ["chip-draft", state];
  return <span className={`chip ${cls}`}>{label}</span>;
}

/** On/off switch (a real checkbox underneath, so it works with keyboard and screen readers). */
export function Toggle({ label, checked, onChange, hideLabel }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-3">
      <span className={hideLabel ? "sr-only" : ""}>{label}</span>
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        aria-hidden="true"
        className="relative h-[26px] w-11 shrink-0 rounded-full bg-[#98A2B3] transition after:absolute after:left-[3px] after:top-[3px] after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:bg-sky-brand peer-checked:after:translate-x-[18px] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-sky-deep"
      />
    </label>
  );
}

/** Labelled horizontal bar: name and value above, a filled track below. */
export function BarRow({ label, value, pct, color = "#2EAADC" }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between gap-3 text-sm">
        <span className="flex items-center gap-2">{label}</span>
        <span className="font-semibold tabular-nums">{value}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-[5px] bg-[#EEF0F4]">
        <div
          className="h-full rounded-[5px]"
          style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }}
        />
      </div>
    </div>
  );
}
