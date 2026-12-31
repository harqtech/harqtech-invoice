import { money, totals } from "../lib.js";

const badge = {
  Paid: "bg-ok-bg text-ok",
  Pending: "bg-warn-bg text-warn",
  Overdue: "bg-bad-bg text-bad",
  Draft: "bg-line-soft text-ink-mid",
};
const fmt = (d) =>
  d
    ? new Date(d + "T00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";

const CAP = "text-[11px] font-semibold uppercase tracking-wider text-ink-muted";

/**
 * The free invoice as it will print.
 * On phones it reflows: long names and emails wrap, items stack, totals use
 * the full width. From `sm` up it is the A4 table layout.
 * `bare`: the A4 layout only, without the card border or shadow, for the PDF
 * made in the browser (whatever the screen width).
 */
export default function InvoicePreview({ inv, bare = false }) {
  const t = totals(inv.items, inv.discount, inv.tax);
  const m = (n) => money(n, inv.currency);
  const line = (i) => (Number(i.qty) || 0) * (Number(i.price) || 0);
  const desc = (i) =>
    i.desc || <span className="text-ink-muted">Untitled item</span>;

  return (
    <div
      id={bare ? undefined : "invoice-preview"}
      className={`paper min-w-0 bg-white text-ink [overflow-wrap:anywhere] ${
        bare
          ? "p-8"
          : "rounded-xl border border-line p-5 shadow-lg sm:p-8"
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          {/* Free invoices have no logo upload, so the contacts sit at the left edge. */}
          {(inv.from.address || inv.from.email) && (
            <div className="min-w-0 text-xs text-ink-muted">
              {inv.from.address && (
                <p className="whitespace-pre-line">{inv.from.address}</p>
              )}
              {inv.from.email && <p>{inv.from.email}</p>}
            </div>
          )}
          <p className="mt-3 text-sm font-bold">{inv.from.name}</p>
        </div>
        <div className="max-w-[50%] shrink-0 text-right">
          <p
            className={`font-display font-extrabold text-sky-deep ${
              bare ? "text-2xl" : "text-xl sm:text-2xl"
            }`}
          >
            INVOICE
          </p>
          <p className="text-xs text-ink-muted">{inv.number}</p>
          <span
            className={`mt-2 inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${badge[inv.status]}`}
          >
            {inv.status}
          </span>
        </div>
      </div>

      <div
        className={`mt-6 grid gap-4 text-sm ${
          bare
            ? "grid-cols-2"
            : "grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-2"
        }`}
      >
        <div className="min-w-0">
          <p className={CAP}>Bill to</p>
          <p className="font-bold">{inv.to.name}</p>
          {inv.to.phone?.trim() && (
            <p className="text-xs text-ink-muted">{inv.to.phone}</p>
          )}
        </div>
        <div className="min-w-0">
          <p className={CAP}>Issued</p>
          <p className="whitespace-nowrap text-xs">{fmt(inv.issued)}</p>
          <p className={`mt-2 ${CAP}`}>Due</p>
          <p className="whitespace-nowrap text-xs">{fmt(inv.due)}</p>
        </div>
      </div>

      {/* Phones: one row per item, amount on the right. */}
      {!bare && (
        <div className="mt-6 text-sm sm:hidden">
          <div className={`flex justify-between gap-3 border-b-2 border-sky-deep pb-2 ${CAP}`}>
            <span>Item</span>
            <span>Amount</span>
          </div>
          {inv.items.map((i) => (
            <div
              key={i.id}
              className="flex items-start justify-between gap-3 border-b border-line py-2.5"
            >
              <div className="min-w-0">
                <p>{desc(i)}</p>
                <p className="text-xs text-ink-muted">
                  {i.qty} × {m(Number(i.price) || 0)}
                </p>
              </div>
              <p className="max-w-[55%] shrink-0 text-right font-semibold">
                {m(line(i))}
              </p>
            </div>
          ))}
        </div>
      )}

      <table
        className={`mt-6 w-full text-sm ${bare ? "" : "hidden sm:table"}`}
      >
        <thead>
          <tr className="border-b-2 border-sky-deep text-left text-[11px] uppercase tracking-wider text-ink-muted">
            <th className="py-2 font-semibold">Item</th>
            <th className="whitespace-nowrap py-2 pl-3 text-right font-semibold">Qty</th>
            <th className="whitespace-nowrap py-2 pl-3 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {inv.items.map((i) => (
            <tr key={i.id} className="border-b border-line">
              <td className="py-2">{desc(i)}</td>
              <td className="whitespace-nowrap py-2 pl-3 text-right">{i.qty}</td>
              <td className="whitespace-nowrap py-2 pl-3 text-right font-semibold">
                {m(line(i))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div
        className={`ml-auto mt-4 space-y-1 text-sm ${
          bare ? "w-64" : "w-full sm:w-72"
        }`}
      >
        <Row k="Subtotal" v={m(t.subtotal)} />
        {Number(inv.discount) > 0 && (
          <Row k={`Discount (${inv.discount}%)`} v={`-${m(t.discount)}`} />
        )}
        {Number(inv.tax) > 0 && <Row k={`Tax (${inv.tax}%)`} v={m(t.tax)} />}
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 border-t-2 border-sky-deep pt-2">
          <span className="font-bold">Total due</span>
          <span className="ml-auto text-right font-display text-xl font-extrabold text-sky-deep">
            {m(t.total)}
          </span>
        </div>
      </div>

      {inv.notes && (
        <div className="mt-6">
          <p className={CAP}>Notes</p>
          <p className="text-xs text-ink-muted">{inv.notes}</p>
        </div>
      )}
      <p className="mt-8 border-t border-line pt-3 text-center text-[11px] text-ink-faint">
        Created with Harq Invoice. Sign up to remove this footer.
      </p>
    </div>
  );
}

const Row = ({ k, v }) => (
  <div className="flex justify-between gap-3 text-ink-muted">
    <span>{k}</span>
    <span className="text-right">{v}</span>
  </div>
);
