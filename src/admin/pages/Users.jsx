import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { request } from "../../api.js";
import { Loading, Notice } from "../../components/ui.jsx";
import {
  AdminProblem,
  AdminTitle,
  Avatar,
  CountTiles,
  DataTable,
  FilterSelect,
  ListFooter,
  PlanChip,
  SearchBox,
  Seg,
  StateChip,
} from "../ui.jsx";
import { adminCall, useAction, useAdmin, useAdminList, useDebounced, useRole } from "../hooks.jsx";
import {
  DJANGO_USERS,
  downloadCsv,
  fmtAgo,
  fmtDay,
  fmtMoney,
  human,
  listOf,
  personEmail,
  personName,
  pick,
  userPlan,
} from "../data.js";

const ANY = [["", "Any"]];
const YES_NO = (yes, no) => [...ANY, ["true", yes], ["false", no]];

const joined = (u) => pick(u, "date_joined", "created_at", "joined");

/** Account and plan details for one user, from GET /admin/users/{id}/. */
function UserDetail({ id, tick, onChanged }) {
  const { me, superuser } = useRole();
  const { data: d, error, loading, missing } = useAdmin(`/users/${id}/`, undefined, tick);
  const act = useAction();
  const [grant, setGrant] = useState({ plan: "business", days: "30" });

  if (loading && !d) return <Loading label="Loading user…" />;
  if (!d)
    return missing ? <p className="py-6 text-center text-sm text-ink-muted">This user could not be found.</p> : <AdminProblem error={error} />;

  const u = d.profile && typeof d.profile === "object" ? { ...d, ...d.profile } : d;
  const name = personName(u);
  const email = personEmail(u);
  const isSelf = String(u.id) === String(me?.id) || (email && email === me?.email);
  // Only superusers can change a staff account; nobody can deactivate themselves.
  const canEdit = !u.is_staff || superuser;
  const planInfo = pick(d, "plan_summary", "plan", "current_plan");
  const planObj = planInfo && typeof planInfo === "object" ? planInfo : {};
  const code = userPlan(d);
  const ends = pick(planObj, "expires_at", "ends_at", "end_date", "current_period_end", "valid_until");
  const usage = pick(planObj, "usage") || pick(d, "usage", "plan_usage");
  const businesses = listOf(pick(d, "businesses"));
  const subs = listOf(pick(d, "subscriptions", "subscription_history"));
  const txs = listOf(pick(d, "recent_transactions", "transactions"));

  const patch = (body, msg) =>
    act.run("patch", async () => {
      await adminCall(`/users/${u.id}/`, { method: "PATCH", body });
      onChanged();
      return msg;
    });

  return (
    <div className="flex flex-col gap-[18px]">
      <div className="flex items-center gap-3.5">
        <Avatar name={name} big />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="truncate text-xl font-bold">{name}</h2>
          <span className="truncate text-[13px] text-ink-muted">{email}</span>
          <span className="flex flex-wrap gap-1.5">
            {u.is_superuser ? (
              <span className="chip chip-pro !text-[11px]">Superuser</span>
            ) : u.is_staff ? (
              <span className="chip chip-biz !text-[11px]">Staff</span>
            ) : null}
            {u.is_active === false && <span className="chip chip-over !text-[11px]">Deactivated</span>}
            {u.is_email_verified === false && <span className="chip chip-pend !text-[11px]">Email not verified</span>}
          </span>
        </div>
      </div>

      <Notice>{act.ok}</Notice>
      <AdminProblem error={act.error} />

      <div className="grid grid-cols-2 gap-3">
        {[
          ["Plan", <PlanChip key="p" plan={code} />],
          ["Plan ends", <span key="e" className="text-sm font-semibold">{ends ? fmtDay(ends) : code === "free" ? "Never (Free)" : "—"}</span>],
          ["Joined", <span key="j" className="text-sm font-semibold">{fmtDay(joined(u))}</span>],
          ["Last sign in", <span key="l" className="text-sm font-semibold">{u.last_login ? fmtAgo(u.last_login) : "Never"}</span>],
        ].map(([k, v]) => (
          <div key={k} className="flex flex-col gap-1 rounded-xl bg-app p-3.5">
            <span className="cap !text-[11px]">{k}</span>
            <span>{v}</span>
          </div>
        ))}
      </div>

      {usage && typeof usage === "object" && (
        <div className="flex flex-col gap-2">
          <h3 className="cap">Usage</h3>
          <CountTiles obj={usage} />
        </div>
      )}

      {/* Staff actions */}
      <div className="flex flex-col gap-2.5">
        {canEdit && !isSelf && (
          <button
            type="button"
            className={`btn w-full ${u.is_active === false ? "btn-p" : "btn-danger"}`}
            disabled={Boolean(act.busy)}
            onClick={() => {
              const off = u.is_active !== false;
              if (off && !window.confirm(`Deactivate ${email}? They will not be able to sign in.`)) return;
              patch({ is_active: !off }, off ? `${email} was deactivated.` : `${email} can sign in again.`);
            }}
          >
            {u.is_active === false ? "Reactivate account" : "Deactivate account"}
          </button>
        )}
        {canEdit && (
          <button
            type="button"
            className="btn w-full"
            disabled={Boolean(act.busy)}
            onClick={() =>
              patch(
                { is_email_verified: !u.is_email_verified },
                u.is_email_verified ? "Email marked as not verified." : "Email marked as verified.",
              )
            }
          >
            {u.is_email_verified ? "Mark email as not verified" : "Mark email as verified"}
          </button>
        )}
        <button
          type="button"
          className="btn w-full"
          disabled={Boolean(act.busy) || !email}
          onClick={() =>
            act.run("reset", async () => {
              await request("/auth/forgot-password/", { method: "POST", body: { email }, auth: false });
              return `Password reset email sent to ${email}.`;
            })
          }
        >
          {act.busy === "reset" ? "Sending…" : "Send password reset email"}
        </button>
        {!canEdit && (
          <p className="text-xs text-ink-muted">This is a staff account: only a superuser can change it.</p>
        )}
      </div>

      {/* Superuser: plans */}
      {superuser && (
        <div className="flex flex-col gap-3 rounded-xl border border-line p-4">
          <h3 className="font-semibold">Give a plan</h3>
          <p className="text-xs text-ink-muted">
            The same plan adds days to it; a different plan replaces it.
          </p>
          <div className="flex gap-2.5">
            <label className="lbl flex-1">
              Plan
              <select className="in !h-11" value={grant.plan} onChange={(e) => setGrant((g) => ({ ...g, plan: e.target.value }))}>
                <option value="business">Business</option>
                <option value="pro">Pro</option>
              </select>
            </label>
            <label className="lbl w-24">
              Days
              <input
                className="in !h-11"
                type="number"
                min="1"
                max="3650"
                value={grant.days}
                onChange={(e) => setGrant((g) => ({ ...g, days: e.target.value }))}
              />
            </label>
          </div>
          <button
            type="button"
            className="btn btn-p w-full"
            disabled={Boolean(act.busy) || !(Number(grant.days) >= 1)}
            onClick={() =>
              act.run("grant", async () => {
                await adminCall(`/users/${u.id}/grant-plan/`, {
                  method: "POST",
                  body: { plan: grant.plan, days: Number(grant.days) },
                });
                onChanged();
                return `${human(grant.plan)} plan given to ${email} for ${grant.days} days.`;
              })
            }
          >
            {act.busy === "grant" ? "Saving…" : `Give ${human(grant.plan)} for ${grant.days || "?"} days`}
          </button>
          {code !== "free" && (
            <button
              type="button"
              className="btn btn-danger w-full"
              disabled={Boolean(act.busy)}
              onClick={() => {
                if (!window.confirm(`End all active plans for ${email}? They drop to Free now.`)) return;
                act.run("revoke", async () => {
                  await adminCall(`/users/${u.id}/revoke-plan/`, { method: "POST" });
                  onChanged();
                  return `${email} is now on the Free plan.`;
                });
              }}
            >
              {act.busy === "revoke" ? "Saving…" : "End plan (back to Free)"}
            </button>
          )}
        </div>
      )}

      {businesses.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="cap">Businesses</h3>
          {businesses.map((b, i) => (
            <div key={b.id ?? i} className="flex flex-col gap-1 rounded-xl bg-app px-3.5 py-3 text-sm">
              <span className="font-semibold">{pick(b, "name", "business_name") || "Business"}</span>
              <span className="flex flex-wrap gap-x-3 text-xs text-ink-muted">
                {Object.entries(b)
                  .filter(([k, v]) => typeof v === "number" && k !== "id")
                  .map(([k, v]) => (
                    <span key={k}>
                      {human(k.replace(/_count$/, ""))}: <b className="text-ink">{v}</b>
                    </span>
                  ))}
              </span>
            </div>
          ))}
        </div>
      )}

      {subs.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="cap">Plan history</h3>
          {subs.map((s, i) => (
            <div key={s.id ?? i} className="flex items-center justify-between gap-2 border-b border-[#EEF0F4] pb-2 text-sm last:border-0">
              <span className="flex items-center gap-2">
                <PlanChip plan={userPlan(s)} small />
                <span className="text-xs text-ink-muted">
                  {fmtDay(pick(s, "started_at", "start_date", "created_at"))} to{" "}
                  {fmtDay(pick(s, "expires_at", "ends_at", "end_date", "current_period_end"))}
                </span>
              </span>
              {s.status && <StateChip state={s.status} />}
            </div>
          ))}
        </div>
      )}

      {txs.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="cap">Recent payments</h3>
          {txs.map((t, i) => (
            <div key={t.id ?? i} className="flex items-center justify-between gap-2 border-b border-[#EEF0F4] pb-2 text-sm last:border-0">
              <span className="flex flex-col">
                <b className="font-semibold tabular-nums">{fmtMoney(pick(t, "amount", "total"), t.currency)}</b>
                <span className="text-xs text-ink-muted">
                  {fmtDay(pick(t, "created_at", "paid_at", "date"))} · {human(pick(t, "purpose") || "payment")}
                </span>
              </span>
              {t.status && <StateChip state={t.status} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Users() {
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [f, setF] = useState({
    plan: params.get("plan") || "",
    is_active: params.get("is_active") || "",
    is_email_verified: params.get("is_email_verified") || "",
    is_staff: params.get("is_staff") || "",
    ordering: "-date_joined",
  });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const term = useDebounced(q.trim());
  const [tick, setTick] = useState(0);
  const [selectedId, setSelectedId] = useState(null);

  const list = useAdminList("/users/", { q: term, ...f }, tick);
  const rows = list.rows;
  const sel = selectedId ?? rows[0]?.id ?? null;

  return (
    <>
      <AdminTitle title="Users">
        <a href={DJANGO_USERS} target="_blank" rel="noreferrer" className="btn" title="Staff accounts are made in Django admin">
          Make someone staff ↗
        </a>
        <button
          type="button"
          className="btn"
          disabled={!rows.length}
          onClick={() =>
            downloadCsv(
              "harqtech-users.csv",
              ["Name", "Email", "Plan", "Email verified", "Active", "Staff", "Joined"],
              rows.map((u) => [personName(u), personEmail(u), userPlan(u), u.is_email_verified, u.is_active, u.is_staff, joined(u)]),
            )
          }
        >
          Export CSV
        </button>
      </AdminTitle>
      <AdminProblem missing={list.missing} error={list.error} />

      <div className="flex flex-wrap items-start gap-5">
        <section className="panel flex min-w-0 flex-[2_1_600px] flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SearchBox value={q} onChange={setQ} placeholder="Search by name or email" />
            <Seg
              label="Filter by plan"
              value={f.plan}
              onChange={set("plan")}
              options={[["", "All"], ["free", "Free"], ["business", "Business"], ["pro", "Pro"]]}
            />
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <FilterSelect label="Account" value={f.is_active} onChange={set("is_active")} options={YES_NO("Active", "Deactivated")} />
            <FilterSelect label="Email" value={f.is_email_verified} onChange={set("is_email_verified")} options={YES_NO("Verified", "Not verified")} />
            <FilterSelect label="Role" value={f.is_staff} onChange={set("is_staff")} options={YES_NO("Staff", "Customers")} />
            <FilterSelect
              label="Order"
              value={f.ordering}
              onChange={set("ordering")}
              options={[["-date_joined", "Newest first"], ["date_joined", "Oldest first"]]}
            />
          </div>

          {list.loading && !list.data ? (
            <Loading label="Loading users…" />
          ) : (
            <DataTable
              dim={list.loading}
              rows={rows}
              selected={sel}
              onRow={(u) => setSelectedId(u.id)}
              empty={list.missing ? "Waiting for the admin API." : "No users match."}
              cols={[
                {
                  key: "user",
                  label: "User",
                  render: (u) => (
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar name={personName(u)} />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-semibold">{personName(u)}</span>
                        <span className="truncate text-xs text-ink-muted">{personEmail(u)}</span>
                      </span>
                    </span>
                  ),
                },
                { key: "plan", label: "Plan", width: "w-[100px]", render: (u) => <PlanChip plan={userPlan(u)} /> },
                {
                  key: "status",
                  label: "Status",
                  width: "w-[130px]",
                  render: (u) => (
                    <span className="flex flex-col items-start gap-1">
                      <StateChip state={u.is_active === false ? "deactivated" : "active"} />
                      {u.is_email_verified === false && (
                        <span className="text-[11px] font-semibold text-[#8A5A00]">Email not verified</span>
                      )}
                      {u.is_staff && <span className="text-[11px] font-semibold text-ink-muted">{u.is_superuser ? "Superuser" : "Staff"}</span>}
                    </span>
                  ),
                },
                { key: "joined", label: "Joined", width: "w-[110px]", render: (u) => <span className="text-ink-muted">{fmtDay(joined(u))}</span> },
              ]}
            />
          )}
          <ListFooter data={list.data} page={list.page} setPage={list.setPage} rows={rows} noun="users" />
        </section>

        {sel != null && (
          <aside className="panel flex min-w-0 flex-[1_1_340px] flex-col" aria-label="User details">
            <UserDetail key={sel} id={sel} tick={tick} onChanged={() => setTick((t) => t + 1)} />
          </aside>
        )}
      </div>
    </>
  );
}
