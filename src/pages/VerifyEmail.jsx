import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { request, session } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import AuthShell from "../components/AuthShell.jsx";
import { ErrorNote, Loading, Notice } from "../components/ui.jsx";

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const { user, reload } = useAuth();
  // "pending" | "ok" | ApiError
  const [result, setResult] = useState("pending");
  const started = useRef(false);

  const [resend, setResend] = useState({ busy: false, sent: false, err: null });

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    request("/auth/verify-email/", {
      method: "POST",
      body: { token },
      auth: false,
    })
      .then(() => {
        setResult("ok");
        if (session.access) reload?.().catch(() => {});
      })
      .catch((e) => setResult(e));
    // Run once per token; reload is stable enough and must not re-trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const doResend = async () => {
    setResend({ busy: true, sent: false, err: null });
    try {
      await request("/auth/resend-verification/", { method: "POST" });
      setResend({ busy: false, sent: true, err: null });
    } catch (e) {
      setResend({ busy: false, sent: false, err: e });
    }
  };

  const failed = !token || (result !== "pending" && result !== "ok");
  const verified = user?.is_email_verified;
  const resendMsg =
    resend.err &&
    (resend.err.code === "throttled"
      ? "Too many requests. Wait a minute and try again."
      : resend.err.message);

  let status;
  if (!token) {
    status = (
      <ErrorNote>
        This verification link is incomplete. Open the link from your email
        again.
      </ErrorNote>
    );
  } else if (result === "pending") {
    status = <Loading label="Checking your link…" />;
  } else if (result === "ok") {
    status = <Notice>Your email is verified. Thank you!</Notice>;
  } else if (verified) {
    status = <Notice>Your email is already verified.</Notice>;
  } else {
    status = (
      <ErrorNote>
        {result?.status === 400
          ? "This verification link is invalid or has expired."
          : result?.message || "We could not verify your email."}
      </ErrorNote>
    );
  }

  return (
    <AuthShell
      heading="One quick check."
      text="Verifying your email keeps your account safe and makes sure invoices and receipts reach you."
      title="Verify your email"
    >
      {status}

      {failed && user && !verified && (
        <div className="flex flex-col gap-3">
          <p className="text-[15px] text-ink-muted">
            We can send a new link to{" "}
            <span className="font-semibold text-ink">{user.email}</span>.
          </p>
          <Notice>
            {resend.sent &&
              "We sent a new verification email. Check your inbox."}
          </Notice>
          <ErrorNote error={resend.err}>{resendMsg}</ErrorNote>
          <button
            type="button"
            className="btn btn-lg w-full"
            onClick={doResend}
            disabled={resend.busy}
          >
            {resend.busy ? "Sending…" : "Resend verification email"}
          </button>
        </div>
      )}

      {result !== "pending" || !token ? (
        user ? (
          <Link to="/app" className="btn btn-p btn-lg w-full">
            Go to dashboard
          </Link>
        ) : (
          <div className="flex flex-col gap-3">
            <Link to="/login" className="btn btn-p btn-lg w-full">
              Sign in
            </Link>
            {failed && (
              <p className="text-center text-sm text-ink-muted">
                Need a new link? Sign in first, then open this link again to
                request one.
              </p>
            )}
          </div>
        )
      ) : null}
    </AuthShell>
  );
}
