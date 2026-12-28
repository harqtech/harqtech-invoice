import { useState } from "react";
import { fileToDataUrl, todayIso } from "../customerSignature.js";
import { prepareSignature } from "../image.js";
import { SignaturePad } from "./SignatureUpload.jsx";
import { IconEdit, IconTrash, IconUpload } from "./icons.jsx";
import { ErrorNote } from "./ui.jsx";

/**
 * The customer's signature on this invoice or receipt: a photo of it, or
 * signed on this screen. Today's date is filled in when it is added.
 * `value`: { pic, date } or null. `onChange(value | null)` may return a
 * promise (keeping it); its error is shown here.
 */
export default function CustomerSignature({ value, onChange, disabled }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [drawing, setDrawing] = useState(false);
  const off = busy || disabled;

  const change = async (next) => {
    setErr(null);
    setBusy(true);
    try {
      await onChange(next);
      return true;
    } catch (e) {
      setErr(e);
      return false;
    } finally {
      setBusy(false);
    }
  };

  /** A signature picture: a photo (`photo`, paper removed) or one signed here. */
  const add = async (file, photo) => {
    if (!file) return;
    setErr(null);
    let pic;
    try {
      setBusy(true);
      pic = await fileToDataUrl(photo ? await prepareSignature(file) : file);
    } catch (e) {
      setErr(e);
      setBusy(false);
      return;
    }
    if (await change({ pic, date: todayIso() })) setDrawing(false);
  };

  return (
    <div className="flex flex-col gap-2.5 sm:ml-8">
      <span className="text-sm font-semibold text-ink-mid">Customer&apos;s signature</span>
      {drawing ? (
        <SignaturePad
          busy={busy}
          saveText="Use this signature"
          label="Signature box. The customer signs here with a finger, a pen or the mouse."
          onSave={(file) => add(file, false)}
          onCancel={() => setDrawing(false)}
        />
      ) : (
        <>
          <div className="relative flex h-[96px] w-full max-w-[320px] items-end justify-center rounded-2xl border border-line bg-white px-5 pb-6">
            {value?.pic ? (
              <img
                src={value.pic}
                alt="Customer's signature"
                className={`max-h-[60px] max-w-full object-contain ${busy ? "opacity-60" : ""}`}
              />
            ) : (
              <span className="mb-2 text-sm text-slate-400">Not signed yet</span>
            )}
            <span
              className="pointer-events-none absolute inset-x-5 bottom-5 border-t border-slate-300"
              aria-hidden="true"
            />
          </div>
          {value?.pic && (
            <label className="flex max-w-[320px] flex-col gap-1.5 text-sm font-semibold text-ink-mid">
              Date signed
              <input
                className="in"
                type="date"
                value={value.date || ""}
                disabled={off}
                onChange={(e) => change({ ...value, date: e.target.value })}
              />
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <label
              className={`btn h-10 text-sm focus-within:ring-2 focus-within:ring-sky-brand/40 ${off ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
              aria-disabled={off || undefined}
            >
              <IconUpload width={16} height={16} />
              {busy ? "Adding…" : value?.pic ? "Upload another" : "Upload a photo"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/heic,image/*"
                className="sr-only"
                disabled={off}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  add(file, true);
                }}
              />
            </label>
            <button
              type="button"
              className="btn h-10 text-sm"
              onClick={() => {
                setErr(null);
                setDrawing(true);
              }}
              disabled={off}
            >
              <IconEdit width={16} height={16} />
              Sign on this screen
            </button>
            {value?.pic && (
              <button
                type="button"
                className="btn h-10 text-sm text-bad"
                onClick={() => change(null)}
                disabled={off}
              >
                <IconTrash width={16} height={16} />
                Remove
              </button>
            )}
          </div>
          <span className="text-xs text-ink-muted">
            Upload a photo of the customer&apos;s signature on paper, or let them sign here. Today&apos;s
            date goes on the Date line. It is kept on this device and shows in the preview, and in
            downloads, shares and prints made here.
          </span>
        </>
      )}
      <ErrorNote error={err} />
    </div>
  );
}
