import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { request } from "../api.js";
import { cropSignature, prepareSignature, signatureFile } from "../image.js";
import { IconEdit, IconTrash, IconUpload } from "./icons.jsx";
import { ErrorNote, Notice } from "./ui.jsx";

// The business owner's signature: a photo of it, or one drawn here with a
// finger, pen or mouse. Saved on the server at once (like the logo), and
// printed on invoices and receipts by the server's templates.

const INK = "#0f172a";
const INK_PX = 2.6; // pen width, in CSS pixels

/** A box to sign in. Calls onSave(File) with the signature as a PNG. */
export function SignaturePad({
  busy,
  onSave,
  onCancel,
  saveText = "Save signature",
  label = "Signature box. Draw your signature here with your finger, a pen or the mouse.",
}) {
  const canvas = useRef(null);
  const stroke = useRef(null);
  const [empty, setEmpty] = useState(true);
  const [err, setErr] = useState(null);

  // The drawing surface matches the box at the screen's sharpness. Later
  // size changes just stretch it; pointer positions are scaled to match.
  useEffect(() => {
    const c = canvas.current;
    const r = c.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    c.width = Math.max(1, Math.round(r.width * dpr));
    c.height = Math.max(1, Math.round(r.height * dpr));
  }, []);

  const point = (e) => {
    const c = canvas.current;
    const r = c.getBoundingClientRect();
    return [((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height];
  };
  const pen = () => {
    const c = canvas.current;
    const ctx = c.getContext("2d");
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = (INK_PX * c.width) / c.getBoundingClientRect().width;
    return ctx;
  };

  const down = (e) => {
    if (busy || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    try {
      // Keep the line going when the finger or mouse leaves the box.
      canvas.current.setPointerCapture?.(e.pointerId);
    } catch {
      /* some browsers refuse for some pens; drawing still works */
    }
    const p = point(e);
    const ctx = pen();
    ctx.beginPath();
    ctx.arc(p[0], p[1], ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    stroke.current = { id: e.pointerId, last: p, mid: p };
    setEmpty(false);
    setErr(null);
  };
  const move = (e) => {
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) return;
    e.preventDefault();
    const ctx = pen();
    const events = e.nativeEvent.getCoalescedEvents?.() || [e];
    for (const ev of events.length ? events : [e]) {
      const p = point(ev);
      const mid = [(s.last[0] + p[0]) / 2, (s.last[1] + p[1]) / 2];
      ctx.beginPath();
      ctx.moveTo(s.mid[0], s.mid[1]);
      ctx.quadraticCurveTo(s.last[0], s.last[1], mid[0], mid[1]);
      ctx.stroke();
      s.last = p;
      s.mid = mid;
    }
  };
  const up = (e) => {
    const s = stroke.current;
    if (!s || s.id !== e.pointerId) return;
    const ctx = pen();
    ctx.beginPath();
    ctx.moveTo(s.mid[0], s.mid[1]);
    ctx.lineTo(s.last[0], s.last[1]);
    ctx.stroke();
    stroke.current = null;
  };

  const clear = () => {
    const c = canvas.current;
    c.getContext("2d").clearRect(0, 0, c.width, c.height);
    stroke.current = null;
    setEmpty(true);
    setErr(null);
  };

  const save = async () => {
    const cropped = cropSignature(canvas.current);
    if (!cropped) {
      setErr(new Error("Sign in the box first."));
      return;
    }
    try {
      onSave(await signatureFile(cropped));
    } catch (e) {
      setErr(e);
    }
  };

  return (
    <div className="flex w-full max-w-[520px] flex-col gap-2.5">
      <div className="relative h-[170px] w-full overflow-hidden rounded-2xl border-2 border-dashed border-line bg-white">
        <canvas
          ref={canvas}
          className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
          aria-label={label}
          role="img"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
        <span
          className="pointer-events-none absolute inset-x-6 bottom-9 border-t border-slate-300"
          aria-hidden="true"
        />
        {empty && (
          <span
            className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-slate-400"
            aria-hidden="true"
          >
            Sign above the line
          </span>
        )}
      </div>
      <ErrorNote error={err} />
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-p h-10 text-sm" onClick={save} disabled={busy || empty}>
          {busy ? "Saving…" : saveText}
        </button>
        <button type="button" className="btn h-10 text-sm" onClick={clear} disabled={busy || empty}>
          Clear
        </button>
        <button type="button" className="btn h-10 text-sm" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/**
 * The signature box in Settings. `signatureUrl`: the saved signature (or
 * null). `onChange(url)`: called after a save or removal with the new link.
 */
export default function SignatureUpload({ businessId, signatureUrl, readOnly, onChange }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [ok, setOk] = useState("");
  const [drawing, setDrawing] = useState(false);
  // The signature just made, shown at once while it uploads.
  const [local, setLocal] = useState("");
  // The server's link to the signature did not open.
  const [broken, setBroken] = useState("");
  const off = busy || readOnly;

  useEffect(() => () => local && URL.revokeObjectURL(local), [local]);

  const send = async (file) => {
    setErr(null);
    setOk("");
    setBroken("");
    setLocal(URL.createObjectURL(file));
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("signature", file, file.name);
      const res = await request(`/businesses/${businessId}/signature/`, {
        method: "POST",
        form: fd,
        timeout: 60000,
      });
      const url = res?.signature_url || "";
      onChange(url || signatureUrl || "");
      setOk(
        url
          ? "Signature saved. It will show on your invoices and receipts."
          : "Signature sent, but the server did not send back a link to it. Reload the page to check it was saved.",
      );
      setDrawing(false);
    } catch (e) {
      setErr(e);
      setLocal("");
    } finally {
      setBusy(false);
    }
  };

  const pick = async (file) => {
    if (!file) return;
    setErr(null);
    setOk("");
    let upload;
    try {
      // Paper made see-through and cropped to the ink, in the browser.
      upload = await prepareSignature(file);
    } catch (e) {
      setErr(e);
      return;
    }
    send(upload);
  };

  const remove = async () => {
    if (!window.confirm("Remove your signature? It will no longer show on your invoices and receipts.")) return;
    setErr(null);
    setOk("");
    setBusy(true);
    try {
      await request(`/businesses/${businessId}/signature/`, { method: "DELETE" });
      setLocal("");
      setBroken("");
      onChange("");
      setOk("Signature removed.");
    } catch (e) {
      // The server may accept uploads before it accepts removal.
      setErr(
        e?.status === 405 || e?.status === 404
          ? new Error(
              "Removing a signature is not available yet. To stop it printing, untick \u201cShow my signature on invoices and receipts\u201d and press Save changes. You can also replace it by uploading or drawing a new one.",
            )
          : e,
      );
    } finally {
      setBusy(false);
    }
  };

  const src = busy && local ? local : broken ? local : signatureUrl || local;

  return (
    <div className="flex flex-col gap-3">
      {drawing ? (
        <SignaturePad busy={busy} onSave={send} onCancel={() => setDrawing(false)} />
      ) : (
        <>
          <div className="relative flex h-[120px] w-full max-w-[360px] items-end justify-center rounded-2xl border border-line bg-white px-6 pb-7">
            {src ? (
              <img
                key={src}
                src={src}
                alt="Your signature"
                className={`max-h-[80px] max-w-full object-contain ${busy ? "opacity-60" : ""}`}
                onError={() => {
                  if (src === signatureUrl) setBroken(signatureUrl);
                }}
              />
            ) : (
              <span className="mb-3 text-sm text-slate-400">No signature yet</span>
            )}
            <span
              className="pointer-events-none absolute inset-x-6 bottom-6 border-t border-slate-300"
              aria-hidden="true"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <label
              className={`btn h-10 text-sm focus-within:ring-2 focus-within:ring-sky-brand/40 ${off ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
              aria-disabled={off || undefined}
            >
              <IconUpload width={16} height={16} />
              {busy ? "Saving…" : "Upload a photo"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/heic,image/*"
                className="sr-only"
                disabled={off}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  pick(file);
                }}
              />
            </label>
            <button
              type="button"
              className="btn h-10 text-sm"
              onClick={() => {
                setErr(null);
                setOk("");
                setDrawing(true);
              }}
              disabled={off}
            >
              <IconEdit width={16} height={16} />
              Draw it
            </button>
            {(signatureUrl || local) && (
              <button type="button" className="btn h-10 text-sm text-bad" onClick={remove} disabled={off}>
                <IconTrash width={16} height={16} />
                Remove
              </button>
            )}
          </div>
          <span className="text-xs text-ink-muted">
            Sign on plain white paper with a dark pen and take a close-up photo. The paper is removed
            for you, so only the ink shows.
          </span>
        </>
      )}
      {readOnly && (
        <p className="rounded-xl bg-warn-bg px-3 py-2 text-xs text-warn">
          Signature changes are off because this business is read-only on your current plan.{" "}
          <Link to="/pricing" className="font-semibold underline">
            See plans
          </Link>
        </p>
      )}
      <div className="flex flex-col gap-2" aria-live="polite">
        <ErrorNote error={err} />
        {broken ? (
          <p className="rounded-xl bg-warn-bg px-3 py-2 text-xs text-warn">
            Your signature was saved, but the server&apos;s link to it does not open, so it may not
            show on invoices. This needs fixing on the server (file storage).
          </p>
        ) : (
          <Notice>{ok}</Notice>
        )}
      </div>
    </div>
  );
}
