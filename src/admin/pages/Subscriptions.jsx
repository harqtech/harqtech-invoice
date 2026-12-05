import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Loading } from "../../components/ui.jsx";
import { AdminProblem, AdminTitle, DataTable, ListFooter, PlanChip, SearchBox, Seg, StateChip, Toggle } from "../ui.jsx";
import { useAdminList, useDebounced } from "../hooks.jsx";
import { downloadCsv, fmtDay, personEmail, personName, pick, userPlan } from "../data.js";

const started = (s) => pick(s, "started_at", "start_date", "starts_at", "created_at");
const ends = (s) => pick(s, "expires_at", "ends_at", "end_date", "current_period_end", "valid_until");

/** Days from today until a date (negative once it has passed). */
const daysLeft = (iso) => {
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : Math.ceil((t - Date.now()) / 864e5);
};

export default function Subscriptions() {
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [status, setStatus] = useState(params.get("status") || "");
  const [plan, setPlan] = useState(params.get("plan") || "");
  const [expiring, setExpiring] = useState(params.get("expiring_in") === "7");
  const term = useDebounced(q.trim());

  const list = useAdminList("/subscriptions/", {
    q: term,
    status,
    plan,
    expiring_in: expiring ? 7 : undefined,
  });
  const rows = list.rows;

  return (
    <>
      <AdminTitle title="Subscriptions" subtitle="Paid plans: who has one, and when it ends.">
        <button
          type="button"
          className="btn"
          disabled={!rows.length}
          onClick={() =>
            downloadCsv(
              "harqtech-subscriptions.csv",
              ["Customer", "Email", "Plan", "Status", "Started", "Ends"],
              rows.map((s) => [personName(s), personEmail(s), userPlan(s), s.status, started(s), ends(s)]),
            )
          }
        >
          Export CSV
        </button>
      </AdminTitle>
      <AdminProblem missing={list.missing} error={list.error} />

      <section className="panel flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search by name or email" />
          <Toggle label="Only plans ending in the next 7 days" checked={expiring} onChange={setExpiring} />
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <Seg
            label="Filter by status"
            value={status}
            onChange={setStatus}
            options={[["", "All"], ["active", "Active"], ["expired", "Expired"], ["cancelled", "Cancelled"]]}
          />
          <Seg
            label="Filter by plan"
            value={plan}
            onChange={setPlan}
            options={[["", "All plans"], ["business", "Business"], ["pro", "Pro"]]}
          />
        </div>

        {list.loading && !list.data ? (
          <Loading label="Loading subscriptions…" />
        ) : (
          <DataTable
            dim={list.loading}
            rows={rows}
            empty={list.missing ? "Waiting for the admin API." : "No subscriptions match."}
            cols={[
              {
                key: "who",
                label: "Customer",
                render: (s) => (
                  <Link
                    to={`/admin/users?q=${encodeURIComponent(personEmail(s))}`}
                    className="flex min-w-0 flex-col hover:text-sky-deep"
                    title="Open in Users"
                  >
                    <span className="truncate font-semibold">{personName(s)}</span>
                    {personEmail(s) && personName(s) !== personEmail(s) && (
                      <span className="truncate text-xs text-ink-muted">{personEmail(s)}</span>
                    )}
                  </Link>
                ),
              },
              { key: "plan", label: "Plan", width: "w-[120px]", render: (s) => <PlanChip plan={userPlan(s)} /> },
              { key: "status", label: "Status", width: "w-[120px]", render: (s) => <StateChip state={s.status} /> },
              { key: "start", label: "Started", width: "w-[130px]", render: (s) => <span className="text-ink-muted">{fmtDay(started(s))}</span> },
              {
                key: "end",
                label: "Ends",
                width: "w-[160px]",
                render: (s) => {
                  const left = daysLeft(ends(s));
                  return (
                    <span className="flex flex-col">
                      <span>{fmtDay(ends(s))}</span>
                      {left != null && left >= 0 && String(s.status).toLowerCase() === "active" && (
                        <span className={`text-xs ${left <= 7 ? "font-semibold text-[#A4201A]" : "text-ink-muted"}`}>
                          {left === 0 ? "Ends today" : `${left} day${left === 1 ? "" : "s"} left`}
                        </span>
                      )}
                    </span>
                  );
                },
              },
            ]}
          />
        )}
        <ListFooter data={list.data} page={list.page} setPage={list.setPage} rows={rows} noun="subscriptions" />
      </section>
    </>
  );
}
