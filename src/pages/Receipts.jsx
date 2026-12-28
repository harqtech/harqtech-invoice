import { Fragment, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { request } from "../api.js";
import { downloadDoc } from "../docOut.js";
import { money } from "../lib.js";
import {
  EmptyState,
  ErrorNote,
  Loading,
  Notice,
  PageHeader,
  Pager,
  StatusChip,
} from "../components/ui.jsx";
import {
  IconDownload,
  IconEdit,
  IconPlus,
  IconSearch,
  IconTrash,
} from "../components/icons.jsx";

// Values accepted by GET /receipts/?status= (StatusD94Enum).
const FILTERS = [
  ["", "All"],
  ["paid", "Paid"],
  ["pending", "Pending"],
  ["void", "Void"],
];
const STATUS_KEYS = FILTERS.map(([k]) => k);

// PaymentMethodEnum.
const METHODS = [
  ["cash", "Cash"],
  ["card", "Card"],
  ["bank_transfer", "Bank transfer"],
  ["mobile_money", "Mobile money"],
  ["other", "Other"],
];
const METHOD_KEYS = METHODS.map(([k]) => k);
const methodName = (v) =>
  METHODS.find(([k]) => k === v)?.[1] ||
  (v ? String(v).replace(/_/g, " ") : "—");

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
/** "2026-11-19" -> "Nov 19, 2026" without timezone shifts. */
function fmtDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  if (!m) return "—";
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}

function fmtMoney(value, currency) {
  const n = Number(value);
  try {
    return money(Number.isFinite(n) ? n : 0, currency || "USD");
  } catch {
    return `${currency || ""} ${(Number.isFinite(n) ? n : 0).toFixed(2)}`.trim();
  }
}

function RowError({ error }) {
  if (error?.code === "plan_limit") {
    return (
      <ErrorNote>
        {error.message || "Your plan does not include this."}{" "}
        <Link to="/pricing" className="font-semibold underline">
          See plans
        </Link>
      </ErrorNote>
    );
  }
  if (error?.code === "email_not_verified") {
    return (
      <ErrorNote>
        Please verify your email address first. Check your inbox for the
        verification link.
      </ErrorNote>
    );
  }
  return <ErrorNote error={error} />;
}

function IconButton({ label, onClick, disabled, danger, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border-0 bg-transparent text-ink-muted transition disabled:cursor-not-allowed disabled:opacity-50 ${
        danger
          ? "hover:bg-bad-bg hover:text-bad"
          : "hover:bg-sky-soft hover:text-sky-deep"
      }`}
    >
      {children}
    </button>
  );
}

export default function Receipts() {
  const { business } = useAuth();
  const [params, setParams] = useSearchParams();
  const readOnly = [true, "true", "True"].includes(business?.is_read_only);

  const rawStatus = params.get("status") || "";
  const status = STATUS_KEYS.includes(rawStatus) ? rawStatus : "";
  const rawMethod = params.get("method") || "";
  const method = METHOD_KEYS.includes(rawMethod) ? rawMethod : "";
  const q = params.get("q") || "";
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);

  // Search box: typed text, pushed to the URL after 300ms.
  const [term, setTerm] = useState(q);
  const [seenQ, setSeenQ] = useState(q);
  if (q !== seenQ) {
    setSeenQ(q);
    // Keep what is typed (e.g. a trailing space) when the URL only trimmed it.
    if (term.trim() !== q) setTerm(q);
  }

  const update = (changes, replace = false) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(changes).forEach(([k, v]) => {
          if (v === "" || v == null || (k === "page" && Number(v) <= 1))
            next.delete(k);
          else next.set(k, String(v));
        });
        return next;
      },
      { replace },
    );
  };

  useEffect(() => {
    const t = term.trim();
    if (t === q) return undefined;
    const timer = setTimeout(() => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (t) next.set("q", t);
          else next.delete("q");
          next.delete("page");
          return next;
        },
        { replace: true },
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [term, q, setParams]);

  // List data. `key` identifies the query; `tick` forces a refresh after deletes.
  const [tick, setTick] = useState(0);
  const businessId = business?.id ?? "";
  const key = JSON.stringify([status, method, q, page, businessId]);
  const [result, setResult] = useState({ key: null, tick: -1 });

  useEffect(() => {
    let live = true;
    request("/receipts/", {
      query: {
        status,
        payment_method: method,
        q,
        page: page > 1 ? page : undefined,
      },
    })
      .then((data) => {
        if (live) setResult({ key, tick, data, error: null });
      })
      .catch((error) => {
        if (!live) return;
        if (error?.status === 404 && page > 1) {
          // The page no longer exists (e.g. after deleting its last receipt).
          update({ page: "" }, true);
          return;
        }
        setResult({ key, tick, data: null, error });
      });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);

  const sameQuery = result.key === key;
  const loading = !sameQuery || result.tick !== tick;
  const data = sameQuery ? result.data : null;
  const listError = sameQuery && !loading ? result.error : null;
  const rows = Array.isArray(data?.results) ? data.results : [];
  const count = typeof data?.count === "number" ? data.count : rows.length;

  // Per-row actions
  const [busy, setBusy] = useState(null); // { id, action }
  const [rowError, setRowError] = useState(null); // { id, error }
  const [confirmId, setConfirmId] = useState(null);
  const [notice, setNotice] = useState("");

  const run = async (rec, action, fn) => {
    setBusy({ id: rec.id, action });
    setRowError(null);
    setNotice("");
    try {
      await fn();
    } catch (error) {
      setRowError({ id: rec.id, error });
    } finally {
      setBusy(null);
    }
  };

  const label = (rec) => rec.number || "this receipt";

  const download = (rec) =>
    run(rec, "pdf", async () => {
      // The server's PDF, or the same design made in the browser if it cannot.
      await downloadDoc("receipt", rec, undefined, business);
    });

  const remove = (rec) =>
    run(rec, "delete", async () => {
      await request(`/receipts/${rec.id}/`, { method: "DELETE" });
      setConfirmId(null);
      setNotice(`Deleted ${label(rec)}.`);
      setTick((t) => t + 1);
    });

  const filtered = Boolean(status || method);
  const filterName = FILTERS.find(([k]) => k === status)?.[1] || "";
  const subtitle = data
    ? `${count} ${count === 1 ? "receipt" : "receipts"}${
        status ? ` · ${filterName.toLowerCase()}` : ""
      }${method ? ` · ${methodName(method).toLowerCase()}` : ""}${
        q ? ` matching “${q}”` : ""
      }`
    : "Every payment you have recorded.";

  let empty = null;
  if (!loading && !listError && rows.length === 0) {
    if (q)
      empty = (
        <EmptyState
          title={`No receipts match “${q}”`}
          action={
            <button
              type="button"
              className="btn h-10"
              onClick={() => {
                setTerm("");
                update({ q: "", page: "" });
              }}
            >
              Clear search
            </button>
          }
        >
          Try a different receipt number or customer name.
        </EmptyState>
      );
    else if (filtered)
      empty = (
        <EmptyState
          title="No receipts with these filters"
          action={
            <button
              type="button"
              className="btn h-10"
              onClick={() => update({ status: "", method: "", page: "" })}
            >
              Show all receipts
            </button>
          }
        >
          Receipts that match will show up here.
        </EmptyState>
      );
    else
      empty = (
        <EmptyState
          title="No receipts yet"
          action={
            !readOnly && (
              <Link to="/app/receipts/new" className="btn btn-p">
                <IconPlus size={18} />
                Create receipt
              </Link>
            )
          }
        >
          Record a payment and its receipt will be listed here. You can also
          create one from a paid invoice.
        </EmptyState>
      );
  }

  return (
    <>
      <PageHeader title="Receipts" subtitle={subtitle}>
        {!readOnly && (
          <Link to="/app/receipts/new" className="btn btn-p">
            <IconPlus size={18} />
            Create receipt
          </Link>
        )}
      </PageHeader>

      {readOnly && (
        <p className="rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn">
          This business is read-only on your current plan. You can view and
          download receipts but not create or change them.{" "}
          <Link to="/pricing" className="font-semibold underline">
            Upgrade your plan
          </Link>
        </p>
      )}
      <Notice>{notice}</Notice>

      <section className="panel flex flex-col gap-4 max-md:!border-0 max-md:!bg-transparent max-md:!p-0 max-md:!shadow-none md:!px-6 md:!py-5">
        <div className="flex flex-wrap items-center justify-between gap-3.5">
          <div className="relative min-w-0 flex-[1_1_280px] md:max-w-[380px]">
            <IconSearch
              size={18}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <input
              className="in h-11 !pl-[38px] text-base sm:text-[15px]"
              type="search"
              aria-label="Search receipts"
              placeholder="Search by number or customer"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2 max-md:w-full">
            <div
              className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 max-md:w-[calc(100%+2rem)] md:mx-0 md:flex-wrap md:px-0 md:pb-0"
              role="group"
              aria-label="Filter by status"
            >
              {FILTERS.map(([k, name]) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={status === k}
                  className={
                    status === k
                      ? "seg on border border-navy !px-4"
                      : "seg border border-line-strong !bg-surface !px-4"
                  }
                  onClick={() => update({ status: k, page: "" })}
                >
                  {name}
                </button>
              ))}
            </div>
            <select
              className="in h-10 w-auto rounded-full !py-0 text-sm"
              aria-label="Filter by payment method"
              value={method}
              onChange={(e) => update({ method: e.target.value, page: "" })}
            >
              <option value="">All methods</option>
              {METHODS.map(([k, name]) => (
                <option key={k} value={k}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <ErrorNote error={listError} />

        {loading && !data ? (
          <Loading label="Loading receipts…" />
        ) : empty ? (
          empty
        ) : rows.length > 0 ? (
          <>
            {/* Phones: one card per receipt, as in the mobile design. */}
            <ul
              className={`flex flex-col gap-3 md:hidden ${loading ? "opacity-60" : ""}`}
              aria-busy={loading}
            >
              {rows.map((rec) => {
                const rowBusy = busy?.id === rec.id;
                const disabled = Boolean(busy) || loading;
                const err = rowError?.id === rec.id ? rowError.error : null;
                const confirming = confirmId === rec.id;
                return (
                  <li
                    key={rec.id}
                    className={`flex flex-col gap-2.5 rounded-2xl border border-line bg-surface px-4 pb-1.5 pt-3.5 ${
                      rowBusy ? "opacity-60" : ""
                    }`}
                    aria-busy={rowBusy}
                  >
                    <Link
                      to={`/app/receipts/${rec.id}`}
                      className="flex items-start justify-between gap-2.5"
                    >
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate text-base font-semibold">
                          {rec.customer_name || "No customer"}
                        </span>
                        <span className="text-[13px] text-ink-muted">
                          {rec.number || "Receipt"}, {fmtDate(rec.issue_date)}
                        </span>
                        {rec.invoice_number && (
                          <span className="truncate text-xs text-ink-muted">
                            For {rec.invoice_number}
                          </span>
                        )}
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-base font-bold tabular-nums">
                          {fmtMoney(rec.total, rec.currency)}
                        </span>
                        <StatusChip status={rec.status} />
                      </span>
                    </Link>
                    <div className="border-t border-line-soft pt-1">
                      {confirming ? (
                        <div className="flex flex-wrap items-center gap-2 py-1">
                          <span className="text-sm font-semibold text-bad">
                            Delete {rec.number || "receipt"}?
                          </span>
                          <button
                            type="button"
                            className="btn btn-danger h-9 px-3 text-sm"
                            disabled={disabled}
                            onClick={() => remove(rec)}
                          >
                            {rowBusy ? "Deleting…" : "Delete"}
                          </button>
                          <button
                            type="button"
                            className="btn h-9 px-3 text-sm"
                            autoFocus
                            disabled={rowBusy}
                            onClick={() => setConfirmId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm text-ink-mid">
                            {methodName(rec.payment_method)}
                          </span>
                          <div className="flex items-center">
                            <IconButton
                              label={`Download PDF of ${label(rec)}`}
                              disabled={disabled}
                              onClick={() => download(rec)}
                            >
                              <IconDownload size={18} />
                            </IconButton>
                            {!readOnly && (
                              <IconButton
                                label={`Delete ${label(rec)}`}
                                danger
                                disabled={disabled}
                                onClick={() => {
                                  setRowError(null);
                                  setConfirmId(rec.id);
                                }}
                              >
                                <IconTrash size={18} />
                              </IconButton>
                            )}
                            {rowBusy && (
                              <span className="sr-only" role="status">
                                Working…
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    {err && (
                      <div className="pb-2">
                        <RowError error={err} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            <div className="hidden overflow-x-auto md:block" aria-busy={loading}>
              <table className="w-full min-w-[920px] table-fixed border-collapse text-left text-sm">
                <colgroup>
                  <col className="w-[130px]" />
                  <col />
                  <col className="w-[130px]" />
                  <col className="w-[140px]" />
                  <col className="w-[140px]" />
                  <col className="w-[96px]" />
                  <col className="w-[260px]" />
                </colgroup>
                <thead>
                  <tr className="cap border-b border-line-soft">
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Receipt
                    </th>
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Customer
                    </th>
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Date
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 pr-3 text-right font-semibold"
                    >
                      Amount
                    </th>
                    <th scope="col" className="py-2.5 pl-3 pr-3 font-semibold">
                      Method
                    </th>
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="py-2.5 pl-1 font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className={loading ? "opacity-60" : undefined}>
                  {rows.map((rec) => {
                    const rowBusy = busy?.id === rec.id;
                    const disabled = Boolean(busy) || loading;
                    const err = rowError?.id === rec.id ? rowError.error : null;
                    const confirming = confirmId === rec.id;
                    return (
                      <Fragment key={rec.id}>
                        <tr
                          className={`border-b border-line-soft align-middle ${
                            rowBusy ? "opacity-60" : ""
                          }`}
                          aria-busy={rowBusy}
                        >
                          <td className="py-2.5 pr-3">
                            <Link
                              to={`/app/receipts/${rec.id}`}
                              className="block truncate font-semibold hover:text-sky-deep hover:underline"
                            >
                              {rec.number || "Receipt"}
                            </Link>
                            {rec.invoice_number && (
                              <span className="block truncate text-xs text-ink-muted">
                                For {rec.invoice_number}
                              </span>
                            )}
                          </td>
                          <td className="truncate py-2.5 pr-3">
                            {rec.customer_name || (
                              <span className="text-ink-muted">
                                No customer
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 text-ink-muted">
                            {fmtDate(rec.issue_date)}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">
                            {fmtMoney(rec.total, rec.currency)}
                          </td>
                          <td className="truncate py-2.5 pl-3 pr-3 text-ink-mid">
                            {methodName(rec.payment_method)}
                          </td>
                          <td className="py-2.5 pr-3">
                            <StatusChip status={rec.status} />
                          </td>
                          <td className="py-1">
                            {confirming ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-bad">
                                  Delete {rec.number || "receipt"}?
                                </span>
                                <button
                                  type="button"
                                  className="btn btn-danger h-9 px-3 text-sm"
                                  disabled={disabled}
                                  onClick={() => remove(rec)}
                                >
                                  {rowBusy ? "Deleting…" : "Delete"}
                                </button>
                                <button
                                  type="button"
                                  className="btn h-9 px-3 text-sm"
                                  autoFocus
                                  disabled={rowBusy}
                                  onClick={() => setConfirmId(null)}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center">
                                <Link
                                  to={`/app/receipts/${rec.id}`}
                                  aria-label={`Open ${label(rec)}`}
                                  title="Open"
                                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-ink-muted hover:bg-sky-soft hover:text-sky-deep"
                                >
                                  <IconEdit size={18} />
                                </Link>
                                <IconButton
                                  label={`Download PDF of ${label(rec)}`}
                                  disabled={disabled}
                                  onClick={() => download(rec)}
                                >
                                  <IconDownload size={18} />
                                </IconButton>
                                {!readOnly && (
                                  <IconButton
                                    label={`Delete ${label(rec)}`}
                                    danger
                                    disabled={disabled}
                                    onClick={() => {
                                      setRowError(null);
                                      setConfirmId(rec.id);
                                    }}
                                  >
                                    <IconTrash size={18} />
                                  </IconButton>
                                )}
                                {rowBusy && (
                                  <span className="sr-only" role="status">
                                    Working…
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                        {err && (
                          <tr>
                            <td colSpan={7} className="py-2">
                              <RowError error={err} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {data && !data.next && !data.previous ? (
              <p className="pt-1 text-sm text-ink-muted">
                Showing {rows.length} of {count}{" "}
                {count === 1 ? "receipt" : "receipts"}
              </p>
            ) : (
              <Pager
                page={page}
                data={data}
                onPage={(p) => update({ page: p })}
              />
            )}
          </>
        ) : null}
      </section>
    </>
  );
}
