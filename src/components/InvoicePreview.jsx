import { money, totals } from "../lib.js";

const badge = {
  Paid: "bg-[#E3F5EA] text-[#0B6B33]",
  Pending: "bg-[#FFF1CC] text-[#7A4B00]",
  Overdue: "bg-[#FDE6E6] text-[#A4201A]",
  Draft: "bg-[#EEF0F4] text-ink-mid",
};
const fmt = (d) =>
  d
    ? new Date(d + "T00:00").toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";

/** `bare`: no card border or shadow, for the PDF made in the browser. */
export default function InvoicePreview({ inv, bare = false }) {
  const t = totals(inv.items, inv.discount, inv.tax);
  const m = (n) => money(n, inv.currency);

  return (
    <div
      id={bare ? undefined : "invoice-preview"}
      className={
        bare
          ? "bg-white p-8"
          : "rounded-xl border border-line bg-white p-8 shadow-lg"
      }
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="grid h-10 w-10 place-items-center rounded-[10px] bg-sky-deep font-display font-extrabold text-white">
            {(inv.from.name || "Y").charAt(0).toUpperCase()}
          </div>
          <p className="mt-3 text-sm font-bold">{inv.from.name}</p>
          <p className="text-xs text-ink-muted">{inv.from.email}</p>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-extrabold text-sky-deep">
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

      <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Bill to
          </p>
          <p className="font-semibold">{inv.to.name}</p>
          <p className="text-xs text-ink-muted">{inv.to.email}</p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Issued
          </p>
          <p className="text-xs">{fmt(inv.issued)}</p>
          <p className="mt-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Due
          </p>
          <p className="text-xs">{fmt(inv.due)}</p>
        </div>
      </div>

      <table className="mt-6 w-full text-sm">
        <thead>
          <tr className="border-b-2 border-sky-deep text-left text-[11px] uppercase tracking-wider text-ink-muted">
            <th className="py-2 font-semibold">Item</th>
            <th className="py-2 text-right font-semibold">Qty</th>
            <th className="py-2 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {inv.items.map((i) => (
            <tr key={i.id} className="border-b border-line">
              <td className="py-2">
                {i.desc || (
                  <span className="text-ink-muted">Untitled item</span>
                )}
              </td>
              <td className="py-2 text-right">{i.qty}</td>
              <td className="py-2 text-right font-semibold">
                {m((Number(i.qty) || 0) * (Number(i.price) || 0))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="ml-auto mt-4 w-64 space-y-1 text-sm">
        <Row k="Subtotal" v={m(t.subtotal)} />
        {Number(inv.discount) > 0 && (
          <Row k={`Discount (${inv.discount}%)`} v={`-${m(t.discount)}`} />
        )}
        {Number(inv.tax) > 0 && <Row k={`Tax (${inv.tax}%)`} v={m(t.tax)} />}
        <div className="flex items-baseline justify-between border-t-2 border-sky-deep pt-2">
          <span className="font-bold">Total due</span>
          <span className="font-display text-xl font-extrabold text-sky-deep">
            {m(t.total)}
          </span>
        </div>
      </div>

      {inv.notes && (
        <div className="mt-6">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Notes
          </p>
          <p className="text-xs text-ink-muted">{inv.notes}</p>
        </div>
      )}
      <p className="mt-8 border-t border-line pt-3 text-center text-[11px] text-[#667085]">
        Created with Harq Invoice. Sign up to remove this footer.
      </p>
    </div>
  );
}

const Row = ({ k, v }) => (
  <div className="flex justify-between text-ink-muted">
    <span>{k}</span>
    <span>{v}</span>
  </div>
);
