// Small shared pieces that match the design's dashboard style.

const STATUS = {
  paid: ["chip-paid", "Paid"],
  pending: ["chip-pend", "Pending"],
  overdue: ["chip-over", "Overdue"],
  draft: ["chip-draft", "Draft"],
  cancelled: ["chip-draft", "Cancelled"],
  void: ["chip-draft", "Void"],
};

/** Coloured pill for an invoice or receipt status, e.g. "paid" or "Pending". */
export function StatusChip({ status }) {
  const key = String(status || "").toLowerCase();
  const [cls, label] = STATUS[key] || [
    "chip-draft",
    key ? key[0].toUpperCase() + key.slice(1) : "Unknown",
  ];
  return <span className={`chip ${cls}`}>{label}</span>;
}

/**
 * Page title, optional subtitle on the left and actions on the right.
 * On phones and tablets it becomes the navy band from the mobile design,
 * running edge to edge under the navy top bar, with the actions full width.
 * Pass `plain` outside the signed-in app shell (public pages) to skip the band.
 */
export function PageHeader({
  title,
  subtitle,
  children,
  plain = false,
  actionsClassName = "",
}) {
  if (plain)
    return (
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-display text-[30px] font-extrabold tracking-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[15px] text-ink-muted">{subtitle}</p>
          )}
        </div>
        {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
      </div>
    );
  return (
    <div className="-mx-4 -mt-6 flex flex-col gap-4 bg-navy px-5 pb-6 pt-2 text-white sm:-mx-8 sm:-mt-7 sm:px-8 lg:m-0 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:bg-transparent lg:p-0 lg:text-ink">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="font-display text-2xl font-extrabold tracking-tight lg:text-[30px]">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-[#CBD5E1] lg:text-[15px] lg:text-ink-muted">
            {subtitle}
          </p>
        )}
      </div>
      {children && (
        <div
          className={`flex flex-wrap gap-2.5 max-lg:[&>*]:flex-1 ${actionsClassName}`}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function Loading({ label = "Loading…" }) {
  return (
    <p className="py-10 text-center text-sm text-ink-muted" role="status">
      {label}
    </p>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center">
      <p className="font-semibold">{title}</p>
      {children && (
        <p className="max-w-sm text-sm text-ink-muted">{children}</p>
      )}
      {action}
    </div>
  );
}

/** Red notice for an ApiError (or any Error). Renders nothing when error is empty. */
export function ErrorNote({ error, children }) {
  if (!error && !children) return null;
  return (
    <p
      className="rounded-xl bg-[#FDE6E6] px-4 py-3 text-sm text-[#A4201A]"
      role="alert"
    >
      {children || error?.message || "Something went wrong."}
    </p>
  );
}

/** Green notice for a success message. */
export function Notice({ children }) {
  if (!children) return null;
  return (
    <p
      className="rounded-xl bg-[#E3F5EA] px-4 py-3 text-sm text-[#0B6B33]"
      role="status"
    >
      {children}
    </p>
  );
}

/** Previous / Next pager for DRF paginated lists ({count, next, previous}). */
export function Pager({ page, data, onPage }) {
  if (!data || (!data.next && !data.previous)) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-sm text-ink-muted">
      <span>
        Page {page}
        {data.count != null ? ` · ${data.count} total` : ""}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          className="btn h-10"
          disabled={!data.previous}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="btn h-10"
          disabled={!data.next}
          onClick={() => onPage(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
