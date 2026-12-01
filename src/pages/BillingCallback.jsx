import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { request } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import Logo from "../components/Logo.jsx";
import { IconCheck, IconClose } from "../components/icons.jsx";

// Query names the payment providers use for the transaction reference.
const REF_KEYS = [
  "reference",
  "trxref",
  "tx_ref",
  "transaction_id",
  "session_id",
];

const FAILED = ["failed", "failure", "abandoned", "cancelled", "canceled", "reversed", "declined", "error"];
const SUCCESS = ["success", "successful", "succeeded", "paid", "completed", "complete", "active"];

/**
 * Reads the untyped /billing/verify/ response: "success" | "pending" | "failed".
 * Only a clear success signal counts as paid; an unknown shape is "pending".
 */
function outcomeOf(res) {
  if (
    res?.status === false ||
    res?.data?.status === false ||
    res?.success === false ||
    res?.paid === false ||
    res?.verified === false
  )
    return "failed";
  const raw =
    typeof res?.status === "string"
      ? res.status
      : (res?.payment_status ??
        res?.transaction?.status ??
        res?.data?.status ??
        "");
  const status = typeof raw === "string" ? raw.toLowerCase() : "";
  if (FAILED.includes(status)) return "failed";
  if (SUCCESS.includes(status)) return "success";
  if (res?.success === true || res?.paid === true || res?.verified === true)
    return "success";
  return "pending";
}

function planNameOf(res) {
  const p = res?.plan;
  return (
    res?.plan_name ||
    (typeof p === "object" ? p?.name : p) ||
    res?.subscription?.plan_name ||
    res?.subscription?.plan?.name ||
    res?.transaction?.plan_name ||
    ""
  );
}

function Shell({ tone, title, children, actions }) {
  const ok = tone === "ok";
  const bad = tone === "bad";
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-app px-4 py-10">
      <Link to="/" aria-label="Harqtech Invoice home">
        <Logo className="h-11" />
      </Link>
      <div className="panel flex w-full max-w-[440px] flex-col items-center gap-4 p-8 text-center">
        {(ok || bad) && (
          <span
            className={`grid h-14 w-14 place-items-center rounded-full ${
              ok ? "bg-[#E3F5EA] text-[#0B6B33]" : "bg-[#FDE6E6] text-[#A4201A]"
            }`}
          >
            {ok ? <IconCheck size={28} /> : <IconClose size={28} />}
          </span>
        )}
        <h1 className="font-display text-2xl font-extrabold tracking-[-0.02em]">
          {title}
        </h1>
        <div className="text-[15px] leading-[1.55] text-ink-muted">
          {children}
        </div>
        {actions && (
          <div className="flex w-full flex-col gap-2.5 pt-2">{actions}</div>
        )}
      </div>
    </div>
  );
}

export default function BillingCallback() {
  const [params] = useSearchParams();
  const { reload } = useAuth();
  const [result, setResult] = useState(null); // {outcome, plan} or {error}
  const started = useRef(false);

  const query = {};
  for (const k of REF_KEYS) {
    const v = params.get(k);
    if (v) query[k] = v;
  }
  const hasRef = Object.keys(query).length > 0;
  const queryKey = JSON.stringify(query);

  useEffect(() => {
    if (!hasRef || started.current) return;
    started.current = true;
    request("/billing/verify/", { query: JSON.parse(queryKey) })
      .then(async (res) => {
        const outcome = outcomeOf(res);
        if (outcome === "success") {
          try {
            await reload();
          } catch {
            // The plan shows up on the next page load anyway.
          }
        }
        setResult({ outcome, plan: planNameOf(res) });
      })
      .catch((error) => setResult({ error }));
  }, [hasRef, queryKey, reload]);

  if (!hasRef)
    return (
      <Shell
        tone="bad"
        title="No payment found"
        actions={
          <Link to="/pricing" className="btn btn-p h-12 w-full rounded-xl">
            Back to pricing
          </Link>
        }
      >
        This page did not receive a payment reference. If you were charged,
        your plan will update shortly. Otherwise, please try again.
      </Shell>
    );

  if (!result)
    return (
      <Shell title="Confirming your payment…">
        <p role="status">This only takes a moment. Please keep this page open.</p>
      </Shell>
    );

  if (result.outcome === "success")
    return (
      <Shell
        tone="ok"
        title="Payment successful"
        actions={
          <Link to="/app" className="btn btn-p h-12 w-full rounded-xl">
            Go to dashboard
          </Link>
        }
      >
        {result.plan
          ? `You are now on the ${result.plan} plan. Thank you for upgrading.`
          : "Your plan has been upgraded. Thank you."}
      </Shell>
    );

  if (result.outcome === "pending")
    return (
      <Shell
        title="Payment is still processing"
        actions={
          <>
            <button
              type="button"
              className="btn btn-p h-12 w-full rounded-xl"
              onClick={() => window.location.reload()}
            >
              Check again
            </button>
            <Link to="/app" className="btn h-12 w-full rounded-xl">
              Go to dashboard
            </Link>
          </>
        }
      >
        Your payment provider has not confirmed the payment yet. Your plan will
        update as soon as it does.
      </Shell>
    );

  const err = result.error;
  return (
    <Shell
      tone="bad"
      title="Payment not completed"
      actions={
        <>
          <Link to="/pricing" className="btn btn-p h-12 w-full rounded-xl">
            Back to pricing
          </Link>
          <Link to="/app" className="btn h-12 w-full rounded-xl">
            Go to dashboard
          </Link>
        </>
      }
    >
      {err?.message && err.code !== "unknown"
        ? err.message
        : "We could not confirm this payment. You have not been upgraded. If you were charged, contact support with your payment reference."}
    </Shell>
  );
}
