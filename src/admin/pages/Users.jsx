import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { request } from "../../api.js";
import { IconSearch } from "../../components/icons.jsx";
import { ErrorNote, Loading, Notice } from "../../components/ui.jsx";
import { AdminTitle, PlanChip, StateChip } from "../ui.jsx";
import { useAdmin, useNotConnected } from "../hooks.jsx";
import {
  USERS,
  USERS_TOTAL,
  djangoUserSearch,
  downloadCsv,
  fmtAgo,
  fmtDay,
  initials,
} from "../data.js";

const FILTERS = [
  ["", "All"],
  ["free", "Free"],
  ["business", "Business"],
  ["pro", "Pro"],
  ["suspended", "Suspended"],
];

const Avatar = ({ name, big }) => (
  <span
    aria-hidden="true"
    className={`inline-flex shrink-0 items-center justify-center rounded-full bg-sky-tint font-bold text-sky-deep ${
      big ? "h-14 w-14 text-lg" : "h-10 w-10 text-sm"
    }`}
  >
    {initials(name)}
  </span>
);

export default function Users() {
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const [term, setTerm] = useState(q.trim());
  const [filter, setFilter] = useState(params.get("plan") || "");
  const [page, setPage] = useState(1);
  const [tick, setTick] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [planEdit, setPlanEdit] = useState({});
  const [busy, setBusy] = useState("");
  const [actionErr, setActionErr] = useState(null);
  const [ok, setOk] = useState("");
  const [notice, notConnected] = useNotConnected();

  // Search 300ms after typing stops.
  useEffect(() => {
    const t = setTimeout(() => {
      setTerm(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, error, loading, live } = useAdmin(
    "/users/",
    { q: term, plan: filter, page: page > 1 ? page : undefined },
    tick,
  );

  // Real users when the backend has the admin API, sample users otherwise.
  const sampleRows = USERS.filter(
    (u) =>
      (!term ||
        u.name.toLowerCase().includes(term.toLowerCase()) ||
        u.email.includes(term.toLowerCase())) &&
      (!filter || (filter === "suspended" ? u.status === "suspended" : u.plan === filter)),
  );
  const rows = live ? data.results || [] : sampleRows;
  const total = live ? data.count : USERS_TOTAL;
  const sel = rows.find((u) => String(u.id) === String(selectedId)) || rows[0];
  const plan = sel ? planEdit[sel.id] ?? sel.plan : "";

  const act = async (label, fn) => {
    setBusy(label);
    setActionErr(null);
    setOk("");
    try {
      await fn();
    } catch (e) {
      setActionErr(e);
    } finally {
      setBusy("");
    }
  };

  const toggleSuspend = () => {
    const suspend = sel.status !== "suspended";
    if (!live) return notConnected(suspend ? "Suspend account" : "Restore account", djangoUserSearch(sel.email));
    return act("suspend", async () => {
      await request(`/admin/users/${sel.id}/${suspend ? "suspend" : "restore"}/`, { method: "POST" });
      setOk(`${sel.name} was ${suspend ? "suspended" : "restored"}.`);
      setTick((t) => t + 1);
    });
  };

  const sendReset = () =>
    !live
      ? notConnected("Send password reset", djangoUserSearch(sel.email)) // sample users are not real people
      : act("reset", async () => {
      await request("/auth/forgot-password/", {
        method: "POST",
        body: { email: sel.email },
        auth: false,
      });
      setOk(`Password reset email sent to ${sel.email}.`);
    });

  return (
    <>
      <AdminTitle title="Users and plans" sample={!live}>
        <button
          type="button"
          className="btn"
          onClick={() =>
            downloadCsv(
              "harqtech-users.csv",
              ["Name", "Email", "Plan", "Documents", "Status", "Joined"],
              rows.map((u) => [u.name, u.email, u.plan, u.docs, u.status, u.joined]),
            )
          }
        >
          Export CSV
        </button>
      </AdminTitle>
      {notice}
      <Notice>{ok}</Notice>
      <ErrorNote error={error || actionErr} />

      <div className="flex flex-wrap items-start gap-5">
        <section className="panel flex min-w-0 flex-[2_1_640px] flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative max-w-[340px] flex-[1_1_260px]">
              <IconSearch
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <input
                className="in !h-11 !pl-[38px] text-[15px]"
                type="search"
                aria-label="Search users"
                placeholder="Search by name or email"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by plan">
              {FILTERS.map(([k, name]) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={filter === k}
                  className={
                    filter === k
                      ? "seg on border border-navy !px-4"
                      : "seg border border-[#98A2B3] !bg-white !px-4"
                  }
                  onClick={() => {
                    setFilter(k);
                    setPage(1);
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          {loading && !data ? (
            <Loading label="Loading users…" />
          ) : rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-muted">No users match.</p>
          ) : (
            <table className={`w-full table-fixed border-collapse text-left text-sm ${loading ? "opacity-60" : ""}`}>
              <colgroup>
                <col className="w-[30%]" />
                <col />
                <col className="w-[110px]" />
                <col className="w-[100px]" />
                <col className="w-[140px]" />
              </colgroup>
              <thead>
                <tr className="cap border-b border-[#EEF0F4]">
                  <th className="py-2.5 font-semibold">User</th>
                  <th className="py-2.5 font-semibold">Email</th>
                  <th className="py-2.5 font-semibold">Plan</th>
                  <th className="py-2.5 pr-4 text-right font-semibold">Documents</th>
                  <th className="py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => {
                  const on = sel && String(sel.id) === String(u.id);
                  return (
                    <tr
                      key={u.id}
                      className={`cursor-pointer border-b border-[#EEF0F4] ${on ? "bg-sky-soft" : "hover:bg-app"}`}
                      onClick={() => setSelectedId(u.id)}
                    >
                      <td className="py-2.5 pl-2">
                        <button
                          type="button"
                          className="flex min-w-0 items-center gap-3 text-left font-semibold"
                          aria-pressed={on}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(u.id);
                          }}
                        >
                          <Avatar name={u.name} />
                          <span className="truncate">{u.name}</span>
                        </button>
                      </td>
                      <td className="truncate py-2.5 text-ink-muted">{u.email}</td>
                      <td className="py-2.5"><PlanChip plan={u.plan} /></td>
                      <td className="py-2.5 pr-4 text-right tabular-nums">{u.docs}</td>
                      <td className="py-2.5"><StateChip state={u.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-ink-muted">
            <span>
              Showing {rows.length} of {Number(total || 0).toLocaleString("en-US")} users
            </span>
            {live && (data.next || data.previous) && (
              <span className="flex gap-2">
                <button type="button" className="btn h-10" disabled={!data.previous} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </button>
                <button type="button" className="btn h-10" disabled={!data.next} onClick={() => setPage((p) => p + 1)}>
                  Next
                </button>
              </span>
            )}
          </div>
        </section>

        {sel && (
          <aside
            className="panel flex min-w-0 flex-[1_1_320px] flex-col gap-[18px]"
            aria-label="User details"
          >
            <div className="flex items-center gap-3.5">
              <Avatar name={sel.name} big />
              <div className="flex min-w-0 flex-col gap-1">
                <h2 className="truncate text-xl font-bold">{sel.name}</h2>
                <span className="truncate text-[13px] text-ink-muted">{sel.email}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                ["Plan", <PlanChip key="p" plan={sel.plan} />],
                ["Documents", <span key="d" className="font-display text-[22px] font-extrabold">{sel.docs}</span>],
                ["Joined", <span key="j" className="text-sm font-semibold">{fmtDay(sel.joined)}</span>],
                [
                  "Last active",
                  <span key="l" className="text-sm font-semibold">
                    {live ? (sel.last_login ? fmtAgo(sel.last_login) : "Never") : sel.lastActive}
                  </span>,
                ],
              ].map(([k, v]) => (
                <div key={k} className="flex flex-col gap-1 rounded-xl bg-app p-3.5">
                  <span className="cap !text-[11px]">{k}</span>
                  <span>{v}</span>
                </div>
              ))}
            </div>
            <label className="lbl">
              Change plan
              <select
                className="in !h-11"
                value={plan}
                onChange={(e) => setPlanEdit((p) => ({ ...p, [sel.id]: e.target.value }))}
              >
                <option value="free">Free</option>
                <option value="business">Business</option>
                <option value="pro">Pro</option>
              </select>
            </label>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                className="btn btn-p w-full"
                disabled={plan === sel.plan}
                onClick={() => notConnected("Changing a plan", djangoUserSearch(sel.email))}
              >
                Save plan change
              </button>
              <button
                type="button"
                className="btn w-full"
                disabled={busy === "reset"}
                onClick={sendReset}
              >
                {busy === "reset" ? "Sending…" : "Send password reset"}
              </button>
              {!sel.is_staff && (
                <button
                  type="button"
                  className="btn btn-danger w-full"
                  disabled={busy === "suspend"}
                  onClick={toggleSuspend}
                >
                  {busy === "suspend"
                    ? "Saving…"
                    : sel.status === "suspended"
                      ? "Restore account"
                      : "Suspend account"}
                </button>
              )}
            </div>
          </aside>
        )}
      </div>
    </>
  );
}
