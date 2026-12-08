import { useState } from "react";
import { Link } from "react-router-dom";
import { Loading } from "../../components/ui.jsx";
import { IconStar } from "../../components/icons.jsx";
import { mailtoLink } from "../../docOut.js";
import { AdminProblem, AdminTitle, FilterSelect, ListFooter, SearchBox, StatCard, StateChip } from "../ui.jsx";
import { adminCall, useAction, useAdminList, useDebounced } from "../hooks.jsx";
import { downloadCsv, fmtAgo, fmtDateTime, human, pick } from "../data.js";

// Messages sent from the Help & feedback page (POST /api/v1/support/).
const KINDS = [
  ["", "Any"],
  ["feedback", "Feedback"],
  ["problem", "Problem"],
  ["idea", "Idea"],
  ["question", "Question"],
];
const KIND_CHIP = { feedback: "chip-paid", problem: "chip-over", idea: "chip-biz", question: "chip-pend" };

const nameOf = (m) => pick(m, "name", "user.full_name", "user_name") || "Anonymous";
const emailOf = (m) => pick(m, "email", "user.email", "user_email") || "";
const ratingOf = (m) => {
  const n = Number(pick(m, "rating"));
  return n >= 1 && n <= 5 ? n : 0;
};
const statusOf = (m) => pick(m, "status") || "open";

function Stars({ n, size = 16 }) {
  if (!n) return <span className="text-[13px] text-ink-muted">No rating</span>;
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <IconStar key={i} size={size} filled={i <= n} className={i <= n ? "text-[#F5B301]" : "text-ink-faint"} />
      ))}
    </span>
  );
}

function KindChip({ kind }) {
  return <span className={`chip ${KIND_CHIP[kind] || "chip-draft"}`}>{human(kind) || "Feedback"}</span>;
}

export default function Support() {
  const [q, setQ] = useState("");
  const [f, setF] = useState({ status: "open", kind: "", rating: "" });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const term = useDebounced(q.trim());
  const [tick, setTick] = useState(0);
  const [selected, setSelected] = useState(null);
  const act = useAction();

  const list = useAdminList("/support/", { q: term, ...f }, tick);
  const rows = list.rows;
  const sel = (selected && rows.find((m) => String(m.id) === String(selected.id))) || selected;

  // Rating summary: the server's when it sends one, else from this page of messages.
  const summary = list.data && !Array.isArray(list.data) ? list.data.summary : null;
  const rated = rows.map(ratingOf).filter(Boolean);
  const average = Number(summary?.average_rating) || (rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : 0);
  const ratingCount = summary?.rating_count ?? rated.length;
  const openCount = summary?.open ?? (f.status === "open" ? list.data?.count ?? rows.length : null);

  const setStatus = (m, status) =>
    act.run(status, async () => {
      const fresh = await adminCall(`/support/${m.id}/`, { method: "PATCH", body: { status } });
      setSelected({ ...m, ...(fresh && typeof fresh === "object" ? fresh : {}), status });
      setTick((t) => t + 1);
      return status === "closed" ? "Marked as done." : "Opened again.";
    });

  return (
    <>
      <AdminTitle title="Feedback" subtitle="Ratings, problems, ideas and questions from the Help & feedback page.">
        <Link to="/support" target="_blank" className="btn">
          Open the page
        </Link>
        <button
          type="button"
          className="btn"
          disabled={!rows.length}
          onClick={() =>
            downloadCsv(
              "harqtech-feedback.csv",
              ["Date", "Name", "Email", "Kind", "Rating", "Status", "Message"],
              rows.map((m) => [pick(m, "created_at"), nameOf(m), emailOf(m), m.kind, ratingOf(m) || "", statusOf(m), m.message]),
            )
          }
        >
          Export CSV
        </button>
      </AdminTitle>

      {list.missing ? (
        <div className="rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn" role="status">
          <strong>The server has no feedback endpoint yet</strong> (<code>/api/v1/support/</code> and{" "}
          <code>/api/v1/admin/support/</code>). Until the backend adds it, the Help &amp; feedback page asks people to
          send their message on WhatsApp or by email instead, so nothing is lost.
        </div>
      ) : (
        <AdminProblem error={list.error} />
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Average rating"
          value={average ? `${average.toFixed(1)} / 5` : "—"}
          note={ratingCount ? `From ${ratingCount} ${ratingCount === 1 ? "rating" : "ratings"}${summary ? "" : " on this page"}` : "No ratings yet"}
        >
          {average > 0 && <Stars n={Math.round(average)} size={18} />}
        </StatCard>
        <StatCard label="Open messages" value={list.missing ? "—" : openCount ?? "—"} note="Waiting for you to read or reply" />
        <StatCard label="Showing" value={list.missing ? "—" : list.data?.count ?? rows.length} note="Messages that match the filters" />
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <section className="panel flex min-w-0 flex-[1_1_420px] flex-col gap-3.5" aria-label="Messages">
          <div className="flex">
            <SearchBox value={q} onChange={setQ} placeholder="Search messages, names or emails" />
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <FilterSelect
              label="Status"
              value={f.status}
              onChange={set("status")}
              options={[["open", "Open"], ["closed", "Done"], ["", "All"]]}
            />
            <FilterSelect label="Kind" value={f.kind} onChange={set("kind")} options={KINDS} />
            <FilterSelect
              label="Rating"
              value={f.rating}
              onChange={set("rating")}
              options={[["", "Any"], ["5", "5 stars"], ["4", "4 stars"], ["3", "3 stars"], ["2", "2 stars"], ["1", "1 star"]]}
            />
          </div>

          {list.loading && !list.data ? (
            <Loading label="Loading messages…" />
          ) : rows.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-muted">
              {list.missing ? "Waiting for the feedback endpoint." : "No messages here."}
            </p>
          ) : (
            <ul className={`flex flex-col transition-opacity ${list.loading ? "opacity-60" : ""}`}>
              {rows.map((m, i) => {
                const on = sel?.id === m.id;
                return (
                  <li key={m.id ?? i}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setSelected(m);
                        act.clear();
                      }}
                      className={`flex w-full flex-col gap-1.5 rounded-[10px] px-3 py-3.5 text-left ${
                        on ? "bg-sky-soft" : "hover:bg-app"
                      } ${i < rows.length - 1 ? "border-b border-line-soft" : ""}`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <KindChip kind={m.kind} />
                          <span className="truncate text-[15px] font-semibold">{nameOf(m)}</span>
                        </span>
                        <span className="shrink-0 text-[13px] text-ink-muted">{fmtAgo(pick(m, "created_at"))}</span>
                      </span>
                      <span className="line-clamp-2 text-sm text-ink-mid">{m.message}</span>
                      <Stars n={ratingOf(m)} size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <ListFooter data={list.data} page={list.page} setPage={list.setPage} rows={rows} noun="messages" />
        </section>

        {sel && (
          <aside className="panel flex min-w-0 flex-[2_1_440px] flex-col gap-4" aria-label="Message">
            <div className="flex flex-wrap items-start justify-between gap-2.5">
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex items-center gap-2">
                  <KindChip kind={sel.kind} />
                  <StateChip state={statusOf(sel) === "closed" ? "closed" : "open"} />
                </div>
                <h2 className="text-xl font-bold">{nameOf(sel)}</h2>
                <span className="text-[13px] text-ink-muted [overflow-wrap:anywhere]">
                  {[emailOf(sel), fmtDateTime(pick(sel, "created_at")), sel.page && `from the ${sel.page}`]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              <Stars n={ratingOf(sel)} size={20} />
            </div>
            <div className="whitespace-pre-wrap rounded-xl bg-app p-4 text-[15px] leading-relaxed [overflow-wrap:anywhere]">
              {sel.message}
            </div>
            {act.ok && (
              <p className="text-sm font-semibold text-ok" role="status">
                {act.ok}
              </p>
            )}
            <AdminProblem error={act.error} />
            <div className="flex flex-wrap gap-2.5">
              {emailOf(sel) && (
                <a
                  className="btn btn-p"
                  href={mailtoLink(
                    emailOf(sel),
                    `Re: your ${human(sel.kind || "feedback").toLowerCase()} on Harqtech Invoice`,
                    `Hello ${nameOf(sel) === "Anonymous" ? "" : nameOf(sel)},\n\nThank you for your message.\n\n\n\n---\nYou wrote:\n${sel.message}`,
                  )}
                >
                  Reply by email
                </a>
              )}
              {statusOf(sel) === "closed" ? (
                <button type="button" className="btn" disabled={Boolean(act.busy)} onClick={() => setStatus(sel, "open")}>
                  {act.busy === "open" ? "Opening…" : "Open again"}
                </button>
              ) : (
                <button type="button" className="btn" disabled={Boolean(act.busy)} onClick={() => setStatus(sel, "closed")}>
                  {act.busy === "closed" ? "Saving…" : "Mark as done"}
                </button>
              )}
              {emailOf(sel) && (
                <Link to={`/admin/users?q=${encodeURIComponent(emailOf(sel))}`} className="btn">
                  View user
                </Link>
              )}
            </div>
          </aside>
        )}
      </div>
    </>
  );
}
