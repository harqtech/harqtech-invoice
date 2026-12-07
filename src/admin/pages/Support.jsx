import { useState } from "react";
import { Link } from "react-router-dom";
import { AdminTitle, StateChip } from "../ui.jsx";
import { useNotConnected } from "../hooks.jsx";
import { TICKETS } from "../data.js";

const TABS = [
  ["open", "Open"],
  ["waiting", "Waiting"],
  ["closed", "Closed"],
];

export default function Support() {
  const [tab, setTab] = useState("open");
  const [selectedId, setSelectedId] = useState(TICKETS[0].id);
  const [reply, setReply] = useState("");
  const [notice, notConnected] = useNotConnected();

  const list = TICKETS.filter((t) => t.status === tab);
  const sel = list.find((t) => t.id === selectedId) || list[0];

  return (
    <>
      <AdminTitle title="Support" sample />
      {notice}

      <div className="flex flex-wrap items-start gap-5">
        <section className="panel flex min-w-0 flex-[1_1_380px] flex-col gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter tickets">
            {TABS.map(([k, name]) => (
              <button
                key={k}
                type="button"
                aria-pressed={tab === k}
                className={
                  tab === k
                    ? "seg on border border-navy !px-4"
                    : "seg border border-line-strong !bg-surface !px-4"
                }
                onClick={() => setTab(k)}
              >
                {name}
                <span className="ml-1.5 opacity-70">
                  {TICKETS.filter((t) => t.status === k).length}
                </span>
              </button>
            ))}
          </div>
          {list.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-muted">No tickets here.</p>
          ) : (
            <ul className="flex flex-col">
              {list.map((t, i) => {
                const on = sel?.id === t.id;
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        setSelectedId(t.id);
                        setReply("");
                      }}
                      className={`flex w-full flex-col gap-1 rounded-[10px] px-3 py-3.5 text-left ${
                        on ? "bg-sky-soft" : "hover:bg-app"
                      } ${i < list.length - 1 ? "border-b border-line-soft" : ""}`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[15px] font-semibold">{t.subject}</span>
                        <StateChip state={t.status === "open" ? t.state : t.status} />
                      </span>
                      <span className="text-[13px] text-ink-muted">
                        {t.from}, {t.when}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {sel && (
          <section className="panel flex min-w-0 flex-[2_1_480px] flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-col gap-1">
                <h2 className="text-xl font-bold">{sel.subject}</h2>
                <span className="text-[13px] text-ink-muted">
                  {sel.from}, {sel.email}, {sel.plan}
                </span>
              </div>
              <StateChip state={sel.status === "open" ? sel.state : sel.status} />
            </div>
            <div className="rounded-xl bg-app p-4 text-[15px] leading-relaxed">{sel.body}</div>
            <label className="lbl">
              Reply
              <textarea
                className="in font-normal"
                rows={5}
                placeholder="Write your reply"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
              />
            </label>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                className="btn btn-p"
                disabled={!reply.trim()}
                onClick={() => notConnected("Send reply")}
              >
                Send reply
              </button>
              <button type="button" className="btn" onClick={() => notConnected("Mark as closed")}>
                Mark as closed
              </button>
              <Link to={`/admin/users?q=${encodeURIComponent(sel.email)}`} className="btn">
                View user
              </Link>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
