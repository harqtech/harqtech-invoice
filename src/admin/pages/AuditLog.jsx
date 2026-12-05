import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loading } from "../../components/ui.jsx";
import { AdminProblem, AdminTitle, DataTable, FilterInput, KeyValues, ListFooter, SearchBox } from "../ui.jsx";
import { useAdminList, useDebounced } from "../hooks.jsx";
import { fmtDateTime, human, personEmail, pick } from "../data.js";

const when = (a) => pick(a, "created_at", "timestamp", "at");
const actor = (a) => {
  const v = pick(a, "actor_email", "actor.email", "actor_name", "actor");
  return v && typeof v === "object" ? personEmail(v) || v.id : v || "System";
};
const target = (a) => {
  const type = pick(a, "target_type", "target.type");
  const id = pick(a, "target_id", "target.id");
  const label = pick(a, "target_repr", "target_label", "target_name");
  return [human(type), label || (id != null ? `#${id}` : "")].filter(Boolean).join(" ") || "—";
};

export default function AuditLog() {
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [f, setF] = useState({
    action: params.get("action") || "",
    actor: params.get("actor") || "",
    target_type: params.get("target_type") || "",
    target_id: params.get("target_id") || "",
  });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const term = useDebounced(q.trim());
  const filters = useDebounced(f);
  const [selected, setSelected] = useState(null);

  const list = useAdminList("/audit-log/", { q: term, ...filters });
  const rows = list.rows;
  const sel = rows.find((a) => String(a.id) === String(selected));

  return (
    <>
      <AdminTitle title="Audit log" subtitle="Who changed what in the admin area, newest first." />
      <AdminProblem missing={list.missing} error={list.error} />

      <div className="flex flex-wrap items-start gap-5">
        <section className="panel flex min-w-0 flex-[2_1_600px] flex-col gap-3.5">
          <div className="flex flex-wrap items-end gap-3">
            <SearchBox value={q} onChange={setQ} placeholder="Search the log" />
            <FilterInput label="Action" value={f.action} onChange={set("action")} placeholder="e.g. grant_plan" />
            <FilterInput label="Actor" value={f.actor} onChange={set("actor")} placeholder="User id" width="w-[110px]" />
            <FilterInput label="Target type" value={f.target_type} onChange={set("target_type")} placeholder="e.g. user" width="w-[130px]" />
            <FilterInput label="Target id" value={f.target_id} onChange={set("target_id")} width="w-[100px]" />
          </div>

          {list.loading && !list.data ? (
            <Loading label="Loading the log…" />
          ) : (
            <DataTable
              dim={list.loading}
              rows={rows}
              selected={sel?.id}
              onRow={(a) => setSelected(a.id)}
              empty={list.missing ? "Waiting for the admin API." : "Nothing in the log matches."}
              cols={[
                { key: "when", label: "When", width: "w-[160px]", render: (a) => <span className="text-ink-muted">{fmtDateTime(when(a))}</span> },
                { key: "actor", label: "Who", width: "w-[26%]", render: (a) => <span className="block truncate">{String(actor(a))}</span> },
                { key: "action", label: "Action", render: (a) => <span className="font-semibold">{human(a.action) || "—"}</span> },
                { key: "target", label: "On", width: "w-[24%]", render: (a) => <span className="block truncate text-ink-muted">{target(a)}</span> },
              ]}
            />
          )}
          <ListFooter data={list.data} page={list.page} setPage={list.setPage} rows={rows} noun="entries" />
        </section>

        {sel && (
          <aside className="panel flex min-w-0 flex-[1_1_340px] flex-col gap-4" aria-label="Entry details">
            <div className="flex flex-col gap-1">
              <h2 className="text-lg font-bold">{human(sel.action) || "Entry"}</h2>
              <span className="text-sm text-ink-muted">
                {fmtDateTime(when(sel))} · {String(actor(sel))}
              </span>
            </div>
            <KeyValues obj={sel} skip={["id"]} />
          </aside>
        )}
      </div>
    </>
  );
}
