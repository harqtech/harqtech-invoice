import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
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
  StateChip,
} from "../ui.jsx";
import { useAdminList, useDebounced } from "../hooks.jsx";
import { downloadCsv, fmtDateTime, fmtMoney, human, personEmail, personName, pick } from "../data.js";

const when = (t) => pick(t, "created_at", "paid_at", "date", "updated_at");
const amount = (t) => pick(t, "amount", "total", "amount_paid");
const reference = (t) => pick(t, "reference", "provider_reference", "paystack_reference", "ref");
const what = (t) => {
  const plan = pick(t, "plan_name", "plan_code", "plan.name", "plan");
  const purpose = human(pick(t, "purpose") || "payment");
  return plan && typeof plan !== "object" ? `${purpose} · ${human(plan)}` : purpose;
};

export default function Payments() {
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [f, setF] = useState({
    status: params.get("status") || "",
    purpose: params.get("purpose") || "",
    currency: params.get("currency") || "",
    provider: params.get("provider") || "",
    date_from: params.get("date_from") || "",
    date_to: params.get("date_to") || "",
  });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const term = useDebounced(q.trim());
  const [selected, setSelected] = useState(null);

  const list = useAdminList("/transactions/", { q: term, ...f });
  const rows = list.rows;
  const sel = rows.find((t) => String(t.id) === String(selected));

  return (
    <>
      <AdminTitle title="Payments" subtitle="Every payment attempt through Paystack: paid, failed and pending.">
        <button
          type="button"
          className="btn"
          disabled={!rows.length}
          onClick={() =>
            downloadCsv(
              "harqtech-payments.csv",
              ["Date", "Customer", "Email", "For", "Amount", "Currency", "Status", "Provider", "Reference"],
              rows.map((t) => [when(t), personName(t), personEmail(t), what(t), amount(t), t.currency, t.status, t.provider, reference(t)]),
            )
          }
        >
          Export CSV
        </button>
      </AdminTitle>
      <AdminProblem missing={list.missing} error={list.error} />

      <div className="flex flex-wrap items-start gap-5">
        <section className="panel flex min-w-0 flex-[2_1_580px] flex-col gap-3.5">
          <div className="flex"><SearchBox value={q} onChange={setQ} placeholder="Search by email or reference" /></div>
          <div className="flex flex-wrap items-end gap-3">
            <FilterSelect
              label="Status"
              value={f.status}
              onChange={set("status")}
              options={[["", "Any"], ["success", "Paid"], ["failed", "Failed"], ["pending", "Pending"], ["abandoned", "Abandoned"]]}
            />
            <FilterSelect
              label="For"
              value={f.purpose}
              onChange={set("purpose")}
              options={[["", "Anything"], ["subscription", "Subscription"], ["template_purchase", "Template purchase"]]}
            />
            <FilterSelect
              label="Currency"
              value={f.currency}
              onChange={set("currency")}
              options={[["", "Any"], ...CURRENCIES.map((c) => [c.code, c.code])]}
            />
            <FilterSelect label="Provider" value={f.provider} onChange={set("provider")} options={[["", "Any"], ["paystack", "Paystack"]]} />
            <FilterInput label="From" type="date" value={f.date_from} onChange={set("date_from")} width="w-[140px]" />
            <FilterInput label="To" type="date" value={f.date_to} onChange={set("date_to")} width="w-[140px]" />
          </div>

          {list.loading && !list.data ? (
            <Loading label="Loading payments…" />
          ) : (
            <DataTable
              dim={list.loading}
              rows={rows}
              selected={sel?.id}
              onRow={(t) => setSelected(t.id)}
              empty={list.missing ? "Waiting for the admin API." : "No payments match."}
              cols={[
                { key: "when", label: "Date", width: "w-[150px]", render: (t) => <span className="text-ink-muted">{fmtDateTime(when(t))}</span> },
                {
                  key: "who",
                  label: "Customer",
                  render: (t) => (
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-semibold">{personName(t)}</span>
                      <span className="truncate text-xs text-ink-muted">{what(t)}</span>
                    </span>
                  ),
                },
                {
                  key: "amount",
                  label: "Amount",
                  width: "w-[130px]",
                  align: "right",
                  render: (t) => <b className="font-semibold">{fmtMoney(amount(t), t.currency)}</b>,
                },
                { key: "status", label: "Status", width: "w-[120px]", render: (t) => <StateChip state={t.status} /> },
              ]}
            />
          )}
          <ListFooter data={list.data} page={list.page} setPage={list.setPage} rows={rows} noun="payments" />
        </section>

        {sel && (
          <aside className="panel flex min-w-0 flex-[1_1_320px] flex-col gap-4" aria-label="Payment details">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="font-display text-2xl font-extrabold tabular-nums">{fmtMoney(amount(sel), sel.currency)}</h2>
                <span className="text-sm text-ink-muted">{what(sel)}</span>
              </div>
              <StateChip state={sel.status} />
            </div>
            {personEmail(sel) && (
              <Link to={`/admin/users?q=${encodeURIComponent(personEmail(sel))}`} className="text-sm font-semibold text-sky-deep hover:underline">
                Open {personEmail(sel)} in Users
              </Link>
            )}
            <KeyValues obj={sel} skip={["id"]} />
          </aside>
        )}
      </div>
    </>
  );
}
