import { useState } from "react";
import { Link } from "react-router-dom";
import { Loading } from "../../components/ui.jsx";
import { AdminProblem, AdminTitle, FilterSelect, PlanChip, SearchBox } from "../ui.jsx";
import { useAdmin, useDebounced, useRole } from "../hooks.jsx";
import { DOC_TYPES, listOf, pick, planCode } from "../data.js";

/** The template's thumbnail, or a small drawn page in its own colour. */
function Thumb({ t, i }) {
  const src = pick(t, "thumbnail_url", "thumbnail");
  const color = pick(t, "default_config.primary_color", "default_config.accent_color") || "#0369A1";
  if (typeof src === "string")
    return (
      <div className="h-[150px] overflow-hidden rounded-[10px] bg-sky-soft p-3">
        <img src={src} alt="" className="h-full w-full rounded-md object-cover object-top" />
      </div>
    );
  return (
    <div className="h-[150px] overflow-hidden rounded-[10px] bg-sky-soft p-3" aria-hidden="true">
      <div className="paper flex h-full flex-col gap-[7px] overflow-hidden rounded-md border border-line bg-white p-2.5">
        {i % 3 === 2 ? (
          <div className="-m-2.5 mb-1 h-[30px]" style={{ background: color }} />
        ) : (
          <div className="flex justify-between">
            <div className="h-[18px] w-[18px] rounded-[5px]" style={{ background: color }} />
            <div className="h-[9px] w-10 rounded-[3px]" style={{ background: color }} />
          </div>
        )}
        <div className="h-1.5 rounded-[3px] bg-line" />
        <div className="h-1.5 rounded-[3px] bg-line" />
        <div className="h-1.5 w-2/3 rounded-[3px] bg-line" />
      </div>
    </div>
  );
}

export default function Templates() {
  const { superuser } = useRole();
  const [q, setQ] = useState("");
  const [f, setF] = useState({ doc_type: "", is_active: "", plan: "" });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const term = useDebounced(q.trim());
  const { data, error, loading, missing } = useAdmin("/templates/", { q: term, ...f });
  const list = listOf(data);

  return (
    <>
      <AdminTitle
        title="Templates"
        subtitle="Invoice and receipt designs: which are live, and which plan unlocks them."
      >
        {superuser && (
          <Link to="/admin/templates/new" className="btn btn-p">
            Add template
          </Link>
        )}
      </AdminTitle>
      <AdminProblem missing={missing} error={error} />

      <div className="flex flex-wrap items-end gap-3">
        <SearchBox value={q} onChange={setQ} placeholder="Search templates" />
        <FilterSelect label="For" value={f.doc_type} onChange={set("doc_type")} options={[["", "Any"], ...DOC_TYPES.slice(0, 2)]} />
        <FilterSelect label="Status" value={f.is_active} onChange={set("is_active")} options={[["", "Any"], ["true", "Live"], ["false", "Off"]]} />
        <FilterSelect
          label="Plan"
          value={f.plan}
          onChange={set("plan")}
          options={[["", "Any"], ["free", "Free"], ["business", "Business"], ["pro", "Pro"]]}
        />
      </div>

      {loading && !data ? (
        <Loading label="Loading templates…" />
      ) : list.length === 0 ? (
        !missing && <p className="panel py-10 text-center text-sm text-ink-muted">No templates match.</p>
      ) : (
        <div className={`grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-5 ${loading ? "opacity-60" : ""}`}>
          {list.map((t, i) => {
            const plan = planCode(pick(t, "min_plan", "required_plan", "plan"));
            const live = t.is_active !== false;
            const type = DOC_TYPES.find(([k]) => k === t.doc_type)?.[1] || "Template";
            return (
              <Link
                key={t.id ?? t.slug}
                to={`/admin/templates/${t.id}`}
                className={`panel flex flex-col gap-3 transition hover:border-sky-brand ${live ? "" : "opacity-75"}`}
              >
                <Thumb t={t} i={i} />
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-base font-semibold">{t.name}</span>
                  <PlanChip plan={plan} small />
                </div>
                <div className="flex items-center justify-between gap-2 text-[13px] text-ink-muted">
                  <span className="truncate">{type}</span>
                  <span className={`chip ${live ? "chip-paid" : "chip-draft"} !text-[11px]`}>{live ? "Live" : "Off"}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
