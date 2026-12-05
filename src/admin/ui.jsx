import { IconSearch } from "../components/icons.jsx";
import { countOf, fmtDateTime, human, initials } from "./data.js";

/** Page title, optional "Sample data" chip and subtitle, actions on the right. */
export function AdminTitle({ title, sample, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-3">
          <h1 className="font-display text-[30px] font-extrabold tracking-tight">{title}</h1>
          {sample && (
            <span
              className="chip chip-draft"
              title="The server has no endpoint for this page yet, so it shows sample numbers."
            >
              Sample data
            </span>
          )}
        </div>
        {subtitle && <p className="text-[15px] text-ink-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2.5">{children}</div>}
    </div>
  );
}

/**
 * Explains an admin request that did not work: the admin API is not on the
 * server yet (404), the account is not staff (403), or another error.
 */
export function AdminProblem({ missing, error }) {
  if (missing)
    return (
      <div className="rounded-xl border border-[#FDE68A] bg-[#FFF8E1] px-4 py-3 text-sm text-[#7A4B00]" role="status">
        <strong>The admin API is not live on the server yet.</strong> This page
        fills in as soon as the backend with <code>/api/v1/admin/</code> is
        deployed on Render.
      </div>
    );
  if (!error) return null;
  const denied = error.status === 403 || error.code === "permission_denied";
  return (
    <p className="rounded-xl bg-[#FDE6E6] px-4 py-3 text-sm text-[#A4201A]" role="alert">
      {denied
        ? "Your account is not allowed to do this. Staff can view the admin area; only superusers can change things."
        : error.message || "Something went wrong."}
      {error.details && typeof error.details === "object" && !denied && (
        <span className="mt-1 block text-xs">
          {Object.entries(error.details)
            .map(([k, v]) => `${human(k)}: ${Array.isArray(v) ? v.join(" ") : String(v)}`)
            .join(" · ")}
        </span>
      )}
    </p>
  );
}

export function StatCard({ label, value, note, up, danger, children }) {
  return (
    <div className="panel flex min-w-0 flex-col gap-2">
      <span className="cap">{label}</span>
      <span
        className={`truncate font-display text-[32px] font-extrabold leading-tight tracking-tight ${
          danger ? "text-[#A4201A]" : ""
        }`}
      >
        {value}
      </span>
      {note && (
        <span className={`text-[13px] ${up ? "font-semibold text-[#0B6B33]" : "text-ink-muted"}`}>{note}</span>
      )}
      {children}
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
  const [cls, label] = PLAN_CHIP[key] || ["chip-biz", human(plan) || "—"];
  return <span className={`chip ${cls} ${small ? "!px-2 !py-0.5 !text-[11px]" : ""}`}>{label}</span>;
}

const STATE_CHIP = {
  active: "chip-paid",
  paid: "chip-paid",
  success: "chip-paid",
  successful: "chip-paid",
  processed: "chip-paid",
  verified: "chip-paid",
  live: "chip-paid",
  pending: "chip-pend",
  processing: "chip-pend",
  waiting: "chip-biz",
  open: "chip-pend",
  new: "chip-over",
  payment_failed: "chip-pend",
  past_due: "chip-over",
  overdue: "chip-over",
  failed: "chip-over",
  error: "chip-over",
  abandoned: "chip-draft",
  reversed: "chip-pend",
  refunded: "chip-pend",
  suspended: "chip-over",
  deactivated: "chip-over",
  inactive: "chip-draft",
  expired: "chip-draft",
  cancelled: "chip-draft",
  canceled: "chip-draft",
  closed: "chip-draft",
  draft: "chip-draft",
  void: "chip-draft",
};
const STATE_LABEL = { success: "Paid", successful: "Paid" };
/** Coloured pill for any status word the API sends ("active", "failed", ...). */
export function StateChip({ state }) {
  const key = String(state ?? "").toLowerCase();
  return (
    <span className={`chip ${STATE_CHIP[key] || "chip-draft"}`}>
      {STATE_LABEL[key] || human(state) || "—"}
    </span>
  );
}

/** Small yes / no pill. */
export function YesNo({ value, yes = "Yes", no = "No" }) {
  return value ? <span className="chip chip-paid">{yes}</span> : <span className="chip chip-draft">{no}</span>;
}

export function Avatar({ name, big }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-sky-tint font-bold text-sky-deep ${
        big ? "h-14 w-14 text-lg" : "h-9 w-9 text-xs"
      }`}
    >
      {initials(name)}
    </span>
  );
}

/** On/off switch (a real checkbox underneath, so it works with keyboard and screen readers). */
export function Toggle({ label, checked, onChange, hideLabel, disabled }) {
  return (
    <label className={`inline-flex items-center gap-3 ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
      <span className={hideLabel ? "sr-only" : ""}>{label}</span>
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={Boolean(checked)}
        disabled={disabled}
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

/** Row of pill buttons for one filter: options are [value, label] pairs. */
export function Seg({ label, value, options, onChange }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map(([k, name]) => (
        <button
          key={name}
          type="button"
          aria-pressed={value === k}
          className={value === k ? "seg on border border-navy !px-4" : "seg border border-[#98A2B3] !bg-white !px-4"}
          onClick={() => onChange(k)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, label }) {
  return (
    <div className="relative min-w-[220px] max-w-[340px] flex-[1_1_240px]">
      <IconSearch
        size={18}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
      />
      <input
        className="in !h-11 !pl-[38px] text-[15px]"
        type="search"
        aria-label={label || placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/** Small labelled select for a filter bar: options are [value, label] pairs. */
export function FilterSelect({ label, value, options, onChange }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-muted">
      {label}
      <select className="in !h-10 !w-auto min-w-[118px] pr-8 text-sm font-medium text-ink" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([k, name]) => (
          <option key={k} value={k}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Small labelled text or date input for a filter bar. */
export function FilterInput({ label, value, onChange, type = "text", placeholder, width = "w-[150px]" }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-muted">
      {label}
      <input
        className={`in !h-10 ${width} text-sm font-medium text-ink`}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

/**
 * Table for admin lists. cols: [{ key, label, width, align, render(row) }].
 * With onRow, rows can be picked (click or Enter) and `selected` is highlighted.
 */
export function DataTable({ cols, rows, rowKey = (r, i) => r.id ?? i, onRow, selected, empty = "Nothing here yet.", dim }) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full table-fixed border-collapse text-left text-sm ${dim ? "opacity-60" : ""}`}>
        <colgroup>
          {cols.map((c) => (
            <col key={c.key} className={c.width || ""} />
          ))}
        </colgroup>
        <thead>
          <tr className="cap border-b border-[#EEF0F4]">
            {cols.map((c) => (
              <th key={c.key} className={`py-2.5 pr-3 font-semibold ${c.align === "right" ? "text-right" : ""}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const k = rowKey(r, i);
            const on = selected != null && String(selected) === String(k);
            return (
              <tr
                key={k}
                className={`border-b border-[#EEF0F4] align-top ${onRow ? "cursor-pointer" : ""} ${on ? "bg-sky-soft" : onRow ? "hover:bg-app" : ""}`}
                onClick={onRow ? () => onRow(r) : undefined}
                onKeyDown={onRow ? (e) => e.key === "Enter" && onRow(r) : undefined}
                tabIndex={onRow ? 0 : undefined}
                aria-selected={onRow ? on : undefined}
              >
                {cols.map((c) => (
                  <td key={c.key} className={`py-3 pr-3 ${c.align === "right" ? "text-right tabular-nums" : ""}`}>
                    {c.render ? c.render(r) : (r[c.key] ?? "—")}
                  </td>
                ))}
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={cols.length} className="py-10 text-center text-ink-muted">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Previous / Next for a paginated admin list. */
export function ListFooter({ data, page, setPage, rows, noun = "items" }) {
  const count = data?.count;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm text-ink-muted">
      <span>
        {count != null
          ? `${Number(count).toLocaleString("en-US")} ${noun}${count ? ` · page ${page}` : ""}`
          : `${rows.length} ${noun}`}
      </span>
      {(data?.next || data?.previous) && (
        <span className="flex gap-2">
          <button type="button" className="btn h-10" disabled={!data.previous} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <button type="button" className="btn h-10" disabled={!data.next} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </span>
      )}
    </div>
  );
}

/** Any value shown readably: numbers, yes/no, short text; objects as JSON. */
export function Value({ v }) {
  if (v == null || v === "") return <span className="text-ink-muted">—</span>;
  if (typeof v === "boolean") return <YesNo value={v} />;
  if (typeof v === "number") return <span className="tabular-nums">{v.toLocaleString("en-US")}</span>;
  if (typeof v === "object") return <JsonBlock value={v} small />;
  // ISO date-times ("2026-12-05T13:45:16Z") read as "Dec 5, 2026, 13:45".
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return <span>{fmtDateTime(v)}</span>;
  return <span className="[overflow-wrap:anywhere]">{String(v)}</span>;
}

/** Fields of an object as label / value rows (skips the keys in `skip`). */
export function KeyValues({ obj, skip = [], cols = 2 }) {
  const entries = Object.entries(obj || {}).filter(([k]) => !skip.includes(k));
  if (!entries.length) return <p className="text-sm text-ink-muted">Nothing to show.</p>;
  return (
    <dl className={`grid gap-x-4 gap-y-3 ${cols === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
      {entries.map(([k, v]) => (
        <div key={k} className={`flex min-w-0 flex-col gap-0.5 ${v && typeof v === "object" ? "col-span-full" : ""}`}>
          <dt className="cap !text-[11px]">{human(k)}</dt>
          <dd className="text-sm">
            <Value v={v} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Pretty-printed JSON in a scrolling box. */
export function JsonBlock({ value, small }) {
  let text;
  try {
    text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  } catch {
    text = String(value);
  }
  return (
    <pre
      className={`overflow-auto whitespace-pre-wrap rounded-lg bg-app p-3 font-mono text-[12px] leading-relaxed text-ink [overflow-wrap:anywhere] ${
        small ? "max-h-40" : "max-h-[420px]"
      }`}
    >
      {text}
    </pre>
  );
}

/** Number tiles for an object of counts, e.g. usage { invoices_this_month: 3 }. */
export function CountTiles({ obj, skip = [] }) {
  const entries = Object.entries(obj || {})
    .filter(([k]) => !skip.includes(k))
    .map(([k, v]) => [k, countOf(v)])
    .filter(([, v]) => v != null);
  if (!entries.length) return null;
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {entries.map(([k, v]) => (
        <div key={k} className="flex flex-col gap-0.5 rounded-xl bg-app px-3.5 py-3">
          <span className="cap !text-[11px]">{human(k)}</span>
          <span className="font-display text-xl font-extrabold tabular-nums">{v.toLocaleString("en-US")}</span>
        </div>
      ))}
    </div>
  );
}
