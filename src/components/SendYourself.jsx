import { useEffect, useRef, useState } from "react";
import { downloadBlob } from "../api.js";
import { canShareFiles, mailtoLink } from "../docOut.js";
import { IconDownload, IconMail, IconSend } from "./icons.jsx";

/**
 * "Send it from your own email or WhatsApp": makes the PDF here, then hands
 * it to the phone's share sheet (WhatsApp, Gmail…), or opens the email app
 * with the address and message filled in and downloads the PDF to attach.
 *
 * Shown when our server cannot send the email, or when someone prefers to
 * send it themselves. It starts making the PDF as soon as it appears.
 *
 * getPdf: async () => Blob. to/subject/text: the email to fill in.
 */
export default function SendYourself({ getPdf, fileName, to, subject, text, reason }) {
  const [st, setSt] = useState({ kind: "preparing" });
  const get = useRef(getPdf);
  useEffect(() => {
    get.current = getPdf;
  });
  useEffect(() => {
    let live = true;
    get
      .current()
      .then((blob) => live && setSt({ kind: "ready", blob }))
      .catch((err) => live && setSt({ kind: "error", err }));
    return () => {
      live = false;
    };
  }, []);

  const blob = st.kind === "ready" ? st.blob : null;
  const share = async () => {
    try {
      await navigator.share({
        files: [new File([blob], fileName, { type: "application/pdf" })],
        title: subject,
        text,
      });
    } catch (e) {
      if (e?.name !== "AbortError") setSt({ kind: "ready", blob, note: "Sharing did not work here. Use the email app or download the PDF instead." });
    }
  };
  const save = () => blob && downloadBlob(blob, fileName);

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-app px-4 py-3.5" role="region" aria-label="Send it yourself">
      {reason && <p className="text-sm text-[#7A4B00]">{reason}</p>}
      <div className="flex flex-col gap-0.5">
        <span className="text-[15px] font-semibold">Send it from your own email or WhatsApp</span>
        <span className="text-[13px] text-ink-muted">
          We make the PDF here. On a phone, Share opens WhatsApp, Gmail and your other apps with the PDF attached.
        </span>
      </div>
      {st.kind === "preparing" && (
        <p className="text-sm text-ink-muted" role="status">
          Preparing the PDF…
        </p>
      )}
      {st.kind === "error" && (
        <p className="text-sm text-[#A4201A]" role="alert">
          The PDF could not be made: {st.err?.message || "please try again."}
        </p>
      )}
      {blob && (
        <>
          <div className="flex flex-wrap gap-2">
            {canShareFiles() && (
              <button type="button" className="btn btn-p h-10 text-sm" onClick={share}>
                <IconSend />
                Share PDF
              </button>
            )}
            <a className="btn h-10 bg-white text-sm" href={mailtoLink(to, subject, text)} onClick={save}>
              <IconMail />
              Open email app
            </a>
            <button type="button" className="btn h-10 bg-white text-sm" onClick={save}>
              <IconDownload />
              Download PDF
            </button>
          </div>
          <p className="text-[13px] text-ink-muted" role="status">
            {st.note || "Open email app fills in the address and message, and downloads the PDF for you to attach."}
          </p>
        </>
      )}
    </div>
  );
}
