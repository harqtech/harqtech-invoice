import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { downloadBlob } from "../api.js";
import { canShareType, whatsappLink } from "../docOut.js";
import {
  IconClose,
  IconCopy,
  IconDownload,
  IconFile,
  IconImage,
  IconShare,
  IconWhatsApp,
} from "./icons.jsx";

const FORMATS = {
  pdf: { label: "PDF", icon: IconFile, type: "application/pdf", ext: "pdf", noun: "PDF" },
  image: { label: "Picture", icon: IconImage, type: "image/png", ext: "png", noun: "picture" },
};

/**
 * "Share receipt": send a saved invoice or receipt to WhatsApp, Instagram,
 * Facebook, Telegram and other apps, as a PDF or as a picture.
 *
 * On phones (and Windows / Mac browsers that can) "Share to apps" opens the
 * device's share sheet with the file attached. Everywhere, WhatsApp opens
 * with the message typed, and the file downloads so it can be attached.
 * Files are made ahead of the tap, because browsers only allow sharing
 * straight after a tap.
 *
 * getPdf / getImage: async () => Blob. text: the chat message.
 * whatsapp: the customer's WhatsApp number ("" lets WhatsApp ask).
 * anchor: ref to the Share button. The panel then pops up from that button
 * (below it, or above it when the button is at the bottom of the screen, as
 * on phones), and closes on a tap outside it or Escape.
 */
export default function ShareDoc({ kind, fileBase, getPdf, getImage, text, whatsapp, onClose, anchor }) {
  const noun = kind === "invoice" ? "invoice" : "receipt";
  const [format, setFormat] = useState("pdf");
  const [files, setFiles] = useState({}); // format -> { blob } | { error }
  const [note, setNote] = useState("");
  const makers = useRef({ pdf: getPdf, image: getImage });
  const closeRef = useRef(onClose);
  useEffect(() => {
    makers.current = { pdf: getPdf, image: getImage };
    closeRef.current = onClose;
  });

  // Pop up from the Share button, and follow it when the page moves.
  const box = useRef(null);
  useLayoutEffect(() => {
    const btn = anchor?.current;
    const el = box.current;
    if (!btn || !el) return undefined;
    const place = () => {
      const r = btn.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const gap = 10;
      const edge = 12;
      const width = Math.min(420, vw - edge * 2);
      const left = Math.min(Math.max(edge, r.right - width), vw - edge - width);
      const below = vh - r.bottom - gap - edge;
      const above = r.top - gap - edge;
      const up = below < 360 && above > below;
      el.dataset.side = up ? "up" : "down";
      el.style.left = `${left}px`;
      el.style.width = `${width}px`;
      el.style.top = up ? "" : `${r.bottom + gap}px`;
      el.style.bottom = up ? `${vh - r.top + gap}px` : "";
      el.style.setProperty("--share-max-h", `${Math.max(200, up ? above : below)}px`);
      el.style.setProperty("--share-arrow-x", `${Math.min(Math.max(r.left + r.width / 2 - left, 22), width - 22)}px`);
      el.style.visibility = "visible";
    };
    place();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(place) : null;
    ro?.observe(btn);
    if (btn.parentElement) ro?.observe(btn.parentElement);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    el.focus({ preventScroll: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor]);

  // Close on a tap outside (the Share button itself toggles it) or Escape.
  useEffect(() => {
    if (!anchor) return undefined;
    const down = (e) => {
      if (box.current?.contains(e.target) || anchor.current?.contains(e.target)) return;
      closeRef.current?.();
    };
    const key = (e) => {
      if (e.key !== "Escape") return;
      closeRef.current?.();
      anchor.current?.focus();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [anchor]);

  // Make the chosen file as soon as it is picked (once per format; again on "Try again").
  const started = useRef({});
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (started.current[format]) return;
    started.current[format] = true;
    makers.current[format]()
      .then((blob) => setFiles((f) => ({ ...f, [format]: { blob } })))
      .catch((error) => {
        started.current[format] = false;
        setFiles((f) => ({ ...f, [format]: { error } }));
      });
  }, [format, tries]);

  const fmt = FORMATS[format];
  const blob = files[format]?.blob || null;
  const error = files[format]?.error || null;
  const fileName = `${fileBase}.${fmt.ext}`;
  const canShare = canShareType(fmt.type, fileName);

  const pick = (k) => {
    setNote("");
    if (files[k]?.error) {
      setFiles((f) => {
        const rest = { ...f };
        delete rest[k];
        return rest;
      });
      setTries((t) => t + 1);
    }
    setFormat(k);
  };
  const save = () => {
    if (blob) downloadBlob(blob, fileName);
  };
  const share = async () => {
    setNote("");
    try {
      await navigator.share({ files: [new File([blob], fileName, { type: fmt.type })], text });
    } catch (e) {
      if (e?.name !== "AbortError")
        setNote("Sharing did not work here. Use WhatsApp or download the file instead.");
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNote("Message copied. Paste it in any chat.");
    } catch {
      setNote("Copying is blocked here. Select the message and copy it yourself.");
    }
  };

  const panel = (
    <section
      className={`panel flex flex-col gap-4 ${anchor ? "max-h-[var(--share-max-h)] overflow-y-auto overscroll-contain !p-5 shadow-[0_12px_40px_rgba(16,24,40,0.22)]" : ""}`}
      aria-label={anchor ? undefined : `Share ${noun}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[17px] font-bold">Share {noun}</h2>
          <p className="text-sm text-ink-muted">
            Send it on WhatsApp, Instagram, Facebook, Telegram and more.
          </p>
        </div>
        <button
          type="button"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] text-ink-muted hover:bg-app"
          aria-label="Close sharing"
          onClick={onClose}
        >
          <IconClose />
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-ink-mid" id="share-format">
          Send as
        </span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby="share-format">
          {Object.entries(FORMATS).map(([k, f]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={format === k}
              onClick={() => pick(k)}
              className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold ${
                format === k ? "pill-on" : "border-line-strong bg-surface text-ink-mid hover:bg-app"
              }`}
            >
              <f.icon size={18} />
              {f.label}
            </button>
          ))}
        </div>
        <p className="text-[13px] text-ink-muted">
          {format === "pdf"
            ? "Best for WhatsApp chats, Telegram and email."
            : "Best for Instagram, Facebook and WhatsApp Status, which do not take PDFs."}
        </p>
      </div>

      {!blob && !error && (
        <p className="text-sm text-ink-muted" role="status">
          Preparing the {fmt.noun}…
        </p>
      )}
      {error && (
        <p className="rounded-xl bg-bad-bg px-4 py-3 text-sm text-bad" role="alert">
          The {fmt.noun} could not be made: {error.message || "please try again."}{" "}
          <button type="button" className="font-semibold underline" onClick={() => pick(format)}>
            Try again
          </button>
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-2">
        {canShare && (
          <button
            type="button"
            className="btn btn-p h-auto min-h-[52px] justify-start whitespace-normal py-2.5 text-left sm:col-span-2"
            onClick={share}
            disabled={!blob}
          >
            <IconShare />
            <span className="flex min-w-0 flex-col">
              <span>Share to apps</span>
              <span className="text-[13px] font-medium opacity-80">
                WhatsApp, Instagram, Facebook, Telegram, X…
              </span>
            </span>
          </button>
        )}
        <a
          className={`btn justify-start ${blob || error ? "" : "pointer-events-none opacity-60"}`}
          href={whatsappLink(whatsapp, text)}
          target="_blank"
          rel="noreferrer"
          onClick={save}
          aria-disabled={!blob && !error}
        >
          <IconWhatsApp className="text-[#25D366]" />
          WhatsApp
        </a>
        <button type="button" className="btn justify-start" onClick={copy}>
          <IconCopy />
          Copy message
        </button>
        <button type="button" className="btn justify-start" onClick={save} disabled={!blob}>
          <IconDownload />
          Download {fmt.noun}
        </button>
      </div>

      <p className="text-[13px] text-ink-muted" role="status">
        {note ||
          (canShare
            ? `Share to apps attaches the ${fmt.noun} for you. WhatsApp opens with the message ready and downloads the ${fmt.noun} to attach.`
            : `WhatsApp opens with the message ready and the ${fmt.noun} downloads, so you can attach it in the chat. For Instagram or Facebook, post the downloaded picture.`)}
      </p>
    </section>
  );

  if (!anchor || typeof document === "undefined") return panel;
  return createPortal(
    <div
      ref={box}
      role="dialog"
      aria-label={`Share ${noun}`}
      tabIndex={-1}
      data-side="down"
      className="group fixed z-[35] outline-none"
      style={{ visibility: "hidden" }}
    >
      {/* Pointer to the Share button. */}
      <span
        aria-hidden="true"
        className="absolute left-[calc(var(--share-arrow-x)-8px)] h-4 w-4 rotate-45 border-line bg-surface group-data-[side=down]:-top-2 group-data-[side=down]:border-l group-data-[side=down]:border-t group-data-[side=up]:-bottom-2 group-data-[side=up]:border-b group-data-[side=up]:border-r"
      />
      {panel}
    </div>,
    document.body,
  );
}
