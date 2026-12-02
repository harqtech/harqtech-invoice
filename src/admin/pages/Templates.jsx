import { ErrorNote, Loading } from "../../components/ui.jsx";
import { AdminTitle, PlanChip } from "../ui.jsx";
import { useAdmin, useApi } from "../hooks.jsx";
import { DJANGO } from "../data.js";

const DOC_TYPE = {
  both: "For invoices and receipts",
  invoice: "For invoices",
  receipt: "For receipts",
};

/** Small drawn page in the template's own colour (or its thumbnail when it has one). */
function Thumb({ t, i }) {
  const color = t.default_config?.primary_color || "#0369A1";
  if (t.thumbnail_url)
    return (
      <div className="h-[140px] overflow-hidden rounded-[10px] bg-sky-soft p-3">
        <img src={t.thumbnail_url} alt="" className="h-full w-full rounded-md object-cover" />
      </div>
    );
  const variant = i % 3;
  return (
    <div className="h-[140px] overflow-hidden rounded-[10px] bg-sky-soft p-3" aria-hidden="true">
      <div className="flex h-full flex-col gap-[7px] overflow-hidden rounded-md border border-line bg-white p-2.5">
        {variant === 2 ? (
          <div className="-m-2.5 mb-1 h-[30px]" style={{ background: color }} />
        ) : (
          <div className="flex justify-between">
            <div className="h-[18px] w-[18px] rounded-[5px]" style={{ background: color }} />
            <div className="h-[9px] w-10 rounded-[3px]" style={{ background: color }} />
          </div>
        )}
        {variant === 0 && <div className="h-0.5" style={{ background: color }} />}
        <div className="h-1.5 rounded-[3px] bg-line" />
        <div className="h-1.5 rounded-[3px] bg-line" />
        <div className="h-1.5 w-2/3 rounded-[3px] bg-line" />
      </div>
    </div>
  );
}

export default function Templates() {
  // Real data: the signed-in account's template list.
  const { data, error, loading } = useApi("/templates/");
  const list = Array.isArray(data) ? data : data?.results || [];
  // Real usage once the backend has the admin API.
  const stats = useAdmin("/stats/", { range: "12m" });
  const usage = Object.fromEntries(
    (stats.data?.template_usage || []).map((u) => [u.name, u.pct]),
  );

  return (
    <>
      <AdminTitle
        title="Templates"
        subtitle="Choose which designs are live and which plan unlocks them."
      >
        <a href={`${DJANGO.templates}add/`} target="_blank" rel="noreferrer" className="btn btn-p">
          Add template
        </a>
      </AdminTitle>

      {loading ? (
        <Loading label="Loading templates…" />
      ) : error ? (
        <ErrorNote error={error} />
      ) : list.length === 0 ? (
        <p className="panel py-10 text-center text-sm text-ink-muted">No templates yet.</p>
      ) : (
        <div className="grid grid-cols-3 gap-5">
          {list.map((t, i) => {
            const premium = t.is_premium === true || String(t.is_premium) === "true";
            const plan = premium ? String(t.required_plan || "pro").toLowerCase() : "free";
            return (
              <div key={t.id || t.slug} className="panel flex flex-col gap-3">
                <Thumb t={t} i={i} />
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-base font-semibold">{t.name}</span>
                  {plan === "free" ? (
                    <span className="chip chip-paid">Free</span>
                  ) : (
                    <PlanChip plan={plan} />
                  )}
                </div>
                <span className="text-[13px] text-ink-muted">
                  {DOC_TYPE[t.doc_type] || "Template"}
                  {stats.live &&
                    (usage[t.name] != null
                      ? ` · used in ${usage[t.name]}% of documents`
                      : " · not used yet")}
                </span>
                <div className="flex items-center justify-between text-sm">
                  <span>Status</span>
                  <span className="chip chip-paid">Live</span>
                </div>
                <a
                  href={t.id ? `${DJANGO.templates}${t.id}/change/` : DJANGO.templates}
                  target="_blank"
                  rel="noreferrer"
                  className="btn h-10 text-sm"
                >
                  Edit in Django admin
                </a>
              </div>
            );
          })}
        </div>
      )}
      <p className="text-xs text-ink-muted">
        These are your live templates from the API. Publishing, pricing and editing
        happen in Django admin until admin endpoints are added.
      </p>
    </>
  );
}
