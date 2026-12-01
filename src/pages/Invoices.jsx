import { Fragment, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { downloadBlob, request } from "../api.js";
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
  IconCheck,
  IconCopy,
  IconDownload,
  IconEdit,
  IconPlus,
  IconReceipt,
  IconSearch,
  IconTrash,
} from "../components/icons.jsx";

// Status values accepted by GET /invoices/?status= (StatusA85Enum in the schema).
const FILTERS = [
  ["", "All"],
  ["paid", "Paid"],
  ["pending", "Pending"],
  ["overdue", "Overdue"],
  ["draft", "Draft"],
];
const STATUS_KEYS = FILTERS.map(([k]) => k);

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

/** Turns an ApiError into what the person should read, with a link where useful. */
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
          ? "hover:bg-[#FDE6E6] hover:text-[#A4201A]"
          : "hover:bg-[#F0F9FF] hover:text-sky-deep"
      }`}
    >
      {children}
    </button>
  );
}

export default function Invoices() {
  const nav = useNavigate();
  const { business } = useAuth();
  const [params, setParams] = useSearchParams();

  const rawStatus = params.get("status") || "";
  const status = STATUS_KEYS.includes(rawStatus) ? rawStatus : "";
  const q = params.get("q") || "";
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);

  // Search box: typed text, pushed to the URL after 300ms.
  const [term, setTerm] = useState(q);
  const [seenQ, setSeenQ] = useState(q);
  if (q !== seenQ) {
    // URL changed from outside (back/forward): follow it. Keep the typed
    // text (with its spaces) when it already matches the URL value.
    setSeenQ(q);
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

  // List data. `key` identifies the query; `tick` forces a refresh after actions.
  const [tick, setTick] = useState(0);
  const businessId = business?.id ?? "";
  const key = JSON.stringify([status, q, page, businessId]);
  const [result, setResult] = useState({ key: null, tick: -1 });

  useEffect(() => {
    let live = true;
    request("/invoices/", {
      query: { status, q, page: page > 1 ? page : undefined },
    })
      .then((data) => {
        if (live) setResult({ key, tick, data, error: null });
      })
      .catch((error) => {
        if (!live) return;
        if (error?.status === 404 && page > 1) {
          // The page no longer exists (e.g. after deleting its last invoice).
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

  const run = async (inv, action, fn) => {
    setBusy({ id: inv.id, action });
    setRowError(null);
    setNotice("");
    try {
      await fn();
    } catch (error) {
      setRowError({ id: inv.id, error });
    } finally {
      setBusy(null);
    }
  };

  const label = (inv) => inv.number || "this invoice";

  const download = (inv) =>
    run(inv, "pdf", async () => {
      const blob = await request(`/invoices/${inv.id}/pdf/`, { as: "blob" });
      downloadBlob(blob, `${inv.number || "invoice"}.pdf`);
    });

  const setPaid = (inv, paid) =>
    run(inv, paid ? "paid" : "pending", async () => {
      await request(
        `/invoices/${inv.id}/${paid ? "mark-paid" : "mark-pending"}/`,
        { method: "POST" },
      );
      setNotice(
        `${label(inv)} marked as ${paid ? "paid" : "pending"}.`.replace(
          /^./,
          (c) => c.toUpperCase(),
        ),
      );
      setTick((t) => t + 1);
    });

  const duplicate = (inv) =>
    run(inv, "duplicate", async () => {
      const copy = await request(`/invoices/${inv.id}/duplicate/`, {
        method: "POST",
      });
      if (copy?.id) nav(`/app/invoices/${copy.id}`);
      else {
        setNotice(`Copied ${label(inv)}.`);
        setTick((t) => t + 1);
      }
    });

  const toReceipt = (inv) =>
    run(inv, "receipt", async () => {
      const res = await request(`/invoices/${inv.id}/create-receipt/`, {
        method: "POST",
      });
      // The schema types this response as an Invoice, but the endpoint creates a
      // receipt. Prefer receipt-specific keys; accept `id` only when it is not
      // the source invoice's own id (a Receipt has an `invoice` field pointing back).
      const id =
        res?.receipt?.id ??
        res?.receipt_id ??
        (res?.id && res.id !== inv.id ? res.id : null);
      nav(id ? `/app/receipts/${id}` : "/app/receipts");
    });

  const remove = (inv) =>
    run(inv, "delete", async () => {
      await request(`/invoices/${inv.id}/`, { method: "DELETE" });
      setConfirmId(null);
      setNotice(`Deleted ${label(inv)}.`);
      setTick((t) => t + 1);
    });

  const filterName = FILTERS.find(([k]) => k === status)?.[1] || "All";
  const subtitle = data
    ? `${count} ${count === 1 ? "invoice" : "invoices"}${
        status ? ` · ${filterName.toLowerCase()}` : ""
      }${q ? ` matching “${q}”` : ""}`
    : "Track what you have billed and what is still owed.";

  let empty = null;
  if (!loading && !listError && rows.length === 0) {
    if (q)
      empty = (
        <EmptyState
          title={`No invoices match “${q}”`}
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
          Try a different invoice number or customer name.
        </EmptyState>
      );
    else if (status)
      empty = (
        <EmptyState
          title={`No ${filterName.toLowerCase()} invoices`}
          action={
            <button
              type="button"
              className="btn h-10"
              onClick={() => update({ status: "", page: "" })}
            >
              Show all invoices
            </button>
          }
        >
          Invoices with this status will show up here.
        </EmptyState>
      );
    else
      empty = (
        <EmptyState
          title="No invoices yet"
          action={
            <Link to="/app/invoices/new" className="btn btn-p">
              <IconPlus size={18} />
              Create invoice
            </Link>
          }
        >
          Create your first invoice and it will be listed here.
        </EmptyState>
      );
  }

  return (
    <>
      <PageHeader title="Invoices" subtitle={subtitle}>
        <Link to="/app/invoices/new" className="btn btn-p">
          <IconPlus size={18} />
          Create invoice
        </Link>
      </PageHeader>

      <Notice>{notice}</Notice>

      <section className="panel flex flex-col gap-4 !px-4 !py-5 sm:!px-6">
        <div className="flex flex-wrap items-end justify-between gap-3.5">
          <label className="lbl min-w-0 max-w-[380px] flex-[1_1_280px]">
            Search invoices
            <span className="relative block">
              <IconSearch
                size={18}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <input
                className="in h-11 !pl-[38px] text-[15px] font-normal"
                type="search"
                placeholder="Search by number or customer"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
            </span>
          </label>
          <div
            className="flex flex-wrap gap-2"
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
                    : "seg border border-[#98A2B3] !bg-white !px-4"
                }
                onClick={() => update({ status: k, page: "" })}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        <ErrorNote error={listError} />

        {loading && !data ? (
          <Loading label="Loading invoices…" />
        ) : empty ? (
          empty
        ) : rows.length > 0 ? (
          <>
            <div className="overflow-x-auto" aria-busy={loading}>
              <table className="w-full min-w-[1120px] table-fixed border-collapse text-left text-sm">
                <colgroup>
                  <col className="w-[110px]" />
                  <col />
                  <col className="w-[120px]" />
                  <col className="w-[120px]" />
                  <col className="w-[130px]" />
                  <col className="w-[104px]" />
                  <col className="w-[336px]" />
                </colgroup>
                <thead>
                  <tr className="cap border-b border-[#EEF0F4]">
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Invoice
                    </th>
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Customer
                    </th>
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Issued
                    </th>
                    <th scope="col" className="py-2.5 pr-3 font-semibold">
                      Due
                    </th>
                    <th
                      scope="col"
                      className="py-2.5 pr-3 text-right font-semibold"
                    >
                      Amount
                    </th>
                    <th scope="col" className="py-2.5 pl-3 font-semibold">
                      Status
                    </th>
                    <th scope="col" className="py-2.5 pl-1 font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className={loading ? "opacity-60" : undefined}>
                  {rows.map((inv) => {
                    const st = String(inv.status || "").toLowerCase();
                    const rowBusy = busy?.id === inv.id;
                    const disabled = Boolean(busy) || loading;
                    const err = rowError?.id === inv.id ? rowError.error : null;
                    const confirming = confirmId === inv.id;
                    const customer =
                      inv.customer_name ||
                      inv.customer_details?.name ||
                      inv.customer?.name ||
                      "";
                    // Paid and draft invoices go to pending; pending/overdue go to paid.
                    const toPaid = st !== "paid" && st !== "draft";
                    return (
                      <Fragment key={inv.id}>
                      <tr
                        className={`border-b border-[#EEF0F4] align-middle ${
                          rowBusy ? "opacity-60" : ""
                        }`}
                        aria-busy={rowBusy}
                      >
                        <td className="truncate py-2.5 pr-3 font-semibold">
                          <Link
                            to={`/app/invoices/${inv.id}`}
                            className="hover:text-sky-deep hover:underline"
                          >
                            {inv.number || "Draft"}
                          </Link>
                        </td>
                        <td className="truncate py-2.5 pr-3">
                          {customer || (
                            <span className="text-ink-muted">No customer</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-ink-muted">
                          {fmtDate(inv.issue_date)}
                        </td>
                        <td className="py-2.5 pr-3 text-ink-muted">
                          {fmtDate(inv.due_date)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">
                          {fmtMoney(inv.total, inv.currency)}
                        </td>
                        <td className="py-2.5 pl-3">
                          <StatusChip status={st} />
                        </td>
                        <td className="py-1">
                          {confirming ? (
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-[#A4201A]">
                                Delete {inv.number || "invoice"}?
                              </span>
                              <button
                                type="button"
                                className="btn btn-danger h-9 px-3 text-sm"
                                disabled={disabled}
                                onClick={() => remove(inv)}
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
                                to={`/app/invoices/${inv.id}`}
                                aria-label={`Open ${label(inv)}`}
                                title="Open"
                                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] text-ink-muted hover:bg-[#F0F9FF] hover:text-sky-deep"
                              >
                                <IconEdit size={18} />
                              </Link>
                              <IconButton
                                label={`Download PDF of ${label(inv)}`}
                                disabled={disabled}
                                onClick={() => download(inv)}
                              >
                                <IconDownload size={18} />
                              </IconButton>
                              <button
                                type="button"
                                className="btn mx-1 h-9 w-[116px] shrink-0 !px-2 text-[13px]"
                                disabled={disabled}
                                onClick={() => setPaid(inv, toPaid)}
                              >
                                {toPaid && <IconCheck size={16} />}
                                {toPaid ? "Mark paid" : "Mark pending"}
                                <span className="sr-only"> {label(inv)}</span>
                              </button>
                              <IconButton
                                label={`Duplicate ${label(inv)}`}
                                disabled={disabled}
                                onClick={() => duplicate(inv)}
                              >
                                <IconCopy size={18} />
                              </IconButton>
                              <IconButton
                                label={`Create receipt from ${label(inv)}`}
                                disabled={disabled}
                                onClick={() => toReceipt(inv)}
                              >
                                <IconReceipt size={18} />
                              </IconButton>
                              <IconButton
                                label={`Delete ${label(inv)}`}
                                danger
                                disabled={disabled}
                                onClick={() => {
                                  setRowError(null);
                                  setConfirmId(inv.id);
                                }}
                              >
                                <IconTrash size={18} />
                              </IconButton>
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
                {count === 1 ? "invoice" : "invoices"}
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
