import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loading } from "../../components/ui.jsx";
import { CURRENCIES } from "../../lib.js";
import {
  AdminProblem,
  AdminTitle,
  DataTable,
  FilterInput,
  FilterSelect,
  KeyValues,
  ListFooter,
  SearchBox,
  Seg,
  StateChip,
  Toggle,
} from "../ui.jsx";
import { useAdmin, useAdminList, useDebounced } from "../hooks.jsx";
import { downloadCsv, fmtDay, fmtMoney, human, listOf, pick } from "../data.js";

const KINDS = {
  invoices: {
    label: "Invoices",
    statuses: [["", "Any"], ["draft", "Draft"], ["pending", "Pending"], ["paid", "Paid"], ["overdue", "Overdue"], ["cancelled", "Cancelled"]],
  },
  receipts: {
    label: "Receipts",
    statuses: [["", "Any"], ["paid", "Paid"], ["void", "Void"]],
  },
};
const METHODS = [["", "Any"], ["cash", "Cash"], ["bank_transfer", "Bank transfer"], ["card", "Card"], ["mobile_money", "Mobile money"], ["other", "Other"]];

const business = (d) => pick(d, "business_name", "business.name", "business_details.name", "business");
const customer = (d) => pick(d, "customer_name", "customer.name", "customer_details.name", "customer");
const issued = (d) => pick(d, "issue_date", "date", "payment_date", "created_at");
const total = (d) => pick(d, "total", "amount", "amount_paid", "grand_total");
const text = (v) => (v && typeof v === "object" ? pick(v, "name", "email") || "—" : v ?? "—");

/** One invoice or receipt, from GET /admin/{kind}/{id}/. */
function DocDetail({ kind, id }) {
  const { data: d, error, loading, missing } = useAdmin(`/${kind}/${id}/`);
  if (loading && !d) return <Loading label="Loading…" />;
  if (!d || String(d.id) !== String(id))
    return missing ? <p className="py-6 text-center text-sm text-ink-muted">Not found.</p> : <AdminProblem error={error} />;
  const items = listOf(pick(d, "items", "line_items"));
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="truncate text-xl font-bold">{d.number || human(kind.slice(0, -1))}</h2>
          <span className="text-sm text-ink-muted">
            {text(business(d))} → {text(customer(d))}
          </span>
        </div>
        {d.status && <StateChip state={d.status} />}
      </div>
      <div className="font-display text-[28px] font-extrabold tabular-nums">{fmtMoney(total(d), d.currency)}</div>
      {d.is_deleted && <span className="chip chip-over w-fit">Deleted</span>}
      {items.length > 0 && (
        <table className="w-full table-fixed border-collapse text-left text-sm">
          <thead>
            <tr className="cap border-b border-[#EEF0F4]">
              <th className="py-2 font-semibold">Item</th>
              <th className="w-[50px] py-2 text-right font-semibold">Qty</th>
              <th className="w-[110px] py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it, i) => (
              <tr key={it.id ?? i} className="border-b border-[#EEF0F4] align-top">
                <td className="py-2 pr-2 [overflow-wrap:anywhere]">{pick(it, "description", "name") || "Item"}</td>
                <td className="py-2 text-right tabular-nums">{pick(it, "quantity", "qty") ?? "—"}</td>
                <td className="py-2 text-right tabular-nums">
                  {fmtMoney(pick(it, "amount", "total", "line_total") ?? Number(it.quantity || 0) * Number(it.unit_price || 0), d.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <KeyValues obj={d} skip={["id", "items", "line_items", "number", "status", "html", "rendered_html"]} />
    </div>
  );
}

export default function Documents() {
  const [params] = useSearchParams();
  const [kind, setKind] = useState(params.get("kind") === "receipts" ? "receipts" : "invoices");
  const [q, setQ] = useState(params.get("q") || "");
  const [f, setF] = useState({
    status: "",
    currency: "",
    payment_method: "",
    date_from: "",
    date_to: "",
    include_deleted: false,
    owner: params.get("owner") || "",
    business: params.get("business") || "",
  });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const term = useDebounced(q.trim());
  const [selected, setSelected] = useState(null);

  const list = useAdminList(`/${kind}/`, {
    q: term,
    status: f.status,
    currency: f.currency,
    payment_method: kind === "receipts" ? f.payment_method : undefined,
    date_from: f.date_from,
    date_to: f.date_to,
    include_deleted: f.include_deleted ? "true" : undefined,
    owner: f.owner,
    business: f.business,
  });
  const rows = list.rows;
  const sel = rows.find((d) => String(d.id) === String(selected)) ? selected : null;

  return (
    <>
      <AdminTitle title="Invoices and receipts" subtitle="Every customer's documents, across all businesses.">
        <button
          type="button"
          className="btn"
          disabled={!rows.length}
          onClick={() =>
            downloadCsv(
              `harqtech-${kind}.csv`,
              ["Number", "Business", "Customer", "Date", "Total", "Currency", "Status"],
              rows.map((d) => [d.number, text(business(d)), text(customer(d)), issued(d), total(d), d.currency, d.status]),
            )
          }
        >
          Export CSV
        </button>
      </AdminTitle>
      <AdminProblem missing={list.missing} error={list.error} />

      <div className="flex flex-wrap items-start gap-5">
        <section className="panel flex min-w-0 flex-[2_1_580px] flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Seg
              label="Document type"
              value={kind}
              onChange={(k) => {
                setKind(k);
                setSelected(null);
                setF((x) => ({ ...x, status: "" }));
              }}
              options={Object.entries(KINDS).map(([k, v]) => [k, v.label])}
            />
            <SearchBox value={q} onChange={setQ} placeholder="Search number, customer or business" />
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <FilterSelect label="Status" value={f.status} onChange={set("status")} options={KINDS[kind].statuses} />
            <FilterSelect label="Currency" value={f.currency} onChange={set("currency")} options={[["", "Any"], ...CURRENCIES.map((c) => [c.code, c.code])]} />
            {kind === "receipts" && <FilterSelect label="Paid by" value={f.payment_method} onChange={set("payment_method")} options={METHODS} />}
            <FilterInput label="From" type="date" value={f.date_from} onChange={set("date_from")} width="w-[140px]" />
            <FilterInput label="To" type="date" value={f.date_to} onChange={set("date_to")} width="w-[140px]" />
            <span className="pb-2 text-sm">
              <Toggle label="Include deleted" checked={f.include_deleted} onChange={set("include_deleted")} />
            </span>
          </div>
          {(f.owner || f.business) && (
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <span className="chip chip-biz">
                {f.owner ? `Owner ${f.owner}` : ""} {f.business ? `Business ${f.business}` : ""}
              </span>
              <button type="button" className="font-semibold text-sky-deep underline" onClick={() => setF((x) => ({ ...x, owner: "", business: "" }))}>
                Show everyone's
              </button>
            </p>
          )}

          {list.loading && !list.data ? (
            <Loading label={`Loading ${kind}…`} />
          ) : (
            <DataTable
              dim={list.loading}
              rows={rows}
              selected={sel}
              onRow={(d) => setSelected(d.id)}
              empty={list.missing ? "Waiting for the admin API." : `No ${kind} match.`}
              cols={[
                {
                  key: "number",
                  label: "Number",
                  width: "w-[130px]",
                  render: (d) => (
                    <span className="flex flex-col">
                      <b className="truncate font-semibold">{d.number || "—"}</b>
                      {d.is_deleted && <span className="text-[11px] font-semibold text-[#A4201A]">Deleted</span>}
                    </span>
                  ),
                },
                {
                  key: "who",
                  label: "Business → customer",
                  render: (d) => (
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold">{text(business(d))}</span>
                      <span className="truncate text-xs text-ink-muted">{text(customer(d))}</span>
                    </span>
                  ),
                },
                { key: "date", label: "Date", width: "w-[120px]", render: (d) => <span className="text-ink-muted">{fmtDay(issued(d))}</span> },
                { key: "total", label: "Total", width: "w-[130px]", align: "right", render: (d) => <b className="font-semibold">{fmtMoney(total(d), d.currency)}</b> },
                { key: "status", label: "Status", width: "w-[110px]", render: (d) => (d.status ? <StateChip state={d.status} /> : "—") },
              ]}
            />
          )}
          <ListFooter data={list.data} page={list.page} setPage={list.setPage} rows={rows} noun={kind} />
        </section>

        {sel != null && (
          <aside className="panel flex min-w-0 flex-[1_1_340px] flex-col" aria-label="Document details">
            <DocDetail key={`${kind}-${sel}`} kind={kind} id={sel} />
          </aside>
        )}
      </div>
    </>
  );
}
