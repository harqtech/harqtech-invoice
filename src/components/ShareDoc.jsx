import { useEffect, useRef, useState } from "react";
import { downloadBlob } from "../api.js";
import { canShareType, whatsappLink } from "../docOut.js";
import {
  IconClose,
  IconCopy,
  IconDownload,
  IconFile,
  IconImage,
  IconMail,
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
 */
export default function ShareDoc({ kind, fileBase, getPdf, getImage, text, whatsapp, onEmail, onClose }) {
  const noun = kind === "invoice" ? "invoice" : "receipt";
  const [format, setFormat] = useState("pdf");
  const [files, setFiles] = useState({}); // format -> { blob } | { error }
  const [note, setNote] = useState("");
  const makers = useRef({ pdf: getPdf, image: getImage });
  useEffect(() => {
    makers.current = { pdf: getPdf, image: getImage };
  });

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

  return (
    <section className="panel flex flex-col gap-4" aria-label={`Share ${noun}`}>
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
        {onEmail && (
          <button type="button" className="btn justify-start" onClick={onEmail}>
            <IconMail />
            Email
          </button>
        )}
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
}
