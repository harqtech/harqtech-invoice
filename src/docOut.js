// Getting a saved invoice or receipt out of the app: its PDF, made by the
// server when it can, or made in this browser from the same design when the
// server cannot (for example while its PDF engine is down: 503).

import { downloadBlob, request } from "./api.js";

/** Errors that mean "the server could not make the PDF", not "you may not". */
const serverCannot = (e) =>
  !e?.status || e.status >= 500 || e.status === 404 || e.status === 405 || e.code === "pdf_unavailable";

/** The server-made HTML of a saved document (the HTML its PDF uses). */
async function previewHtml(kind, id) {
  const text = await request(`/${kind}s/${id}/preview/`, { as: "text" });
  if (/^\s*\{/.test(text)) {
    try {
      const j = JSON.parse(text);
      return j?.html ?? j?.content ?? "";
    } catch {
      /* plain HTML after all */
    }
  }
  return text;
}

/** "INV-0001.pdf" */
export const pdfName = (kind, doc) => `${doc?.number || kind}.pdf`;

/**
 * PDF Blob of a saved invoice or receipt. kind: "invoice" | "receipt".
 * `html`: the document's HTML when the page already has it (the editor's
 * preview), so the browser copy matches what is on screen.
 */
export async function docPdf(kind, doc, html) {
  try {
    return await request(`/${kind}s/${doc.id}/pdf/`, { as: "blob" });
  } catch (e) {
    if (!serverCannot(e)) throw e;
    const src = html || (await previewHtml(kind, doc.id).catch(() => ""));
    if (!src) throw e;
    const { htmlPdfInBrowser } = await import("./browserPdf.js");
    return htmlPdfInBrowser(src, doc.number || kind);
  }
}

/** Downloads the PDF (see docPdf). */
export async function downloadDoc(kind, doc, html) {
  downloadBlob(await docPdf(kind, doc, html), pdfName(kind, doc));
}

/** Whether this browser can hand a PDF to another app (phones: WhatsApp, Gmail…). */
export const canShareFiles = () => {
  try {
    const probe = new File([new Blob(["%PDF"])], "x.pdf", { type: "application/pdf" });
    return Boolean(navigator.canShare?.({ files: [probe] }));
  } catch {
    return false;
  }
};

/** mailto: link with the address, subject and message filled in. */
export const mailtoLink = (to, subject, body) =>
  `mailto:${encodeURIComponent(to || "").replace(/%40/g, "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/** A send error that is the server's fault (its email or PDF service), not the form's. */
export const serverCouldNotSend = (e) =>
  !e?.status || e.status >= 500 || /mail|smtp|pdf|unavailable|send_failed/i.test(e.code || "");

/** "Hello Ada,\n\nPlease find attached invoice INV-0001 for ₦9,000, due 3 Dec 2026.\n…" */
export function emailText({ kind, number, customer, amount, due, message, business }) {
  const dueText = due
    ? `, due ${new Date(`${due}T00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
    : "";
  const lines = [
    `Hello${customer ? ` ${customer}` : ""},`,
    "",
    kind === "receipt"
      ? `Thank you for your payment. Please find attached receipt ${number || ""}${amount ? ` for ${amount}` : ""}.`
      : `Please find attached invoice ${number || ""}${amount ? ` for ${amount}` : ""}${dueText}.`,
  ];
  if (message) lines.push("", message);
  lines.push("", "Thank you,", business || "");
  return lines.join("\n").replace(/ +\./g, ".").trim();
}

/** "Invoice INV-0001 from Ada Designs" */
export const emailSubject = (kind, number, business) =>
  `${kind === "receipt" ? "Receipt" : "Invoice"}${number ? ` ${number}` : ""}${business ? ` from ${business}` : ""}`;
