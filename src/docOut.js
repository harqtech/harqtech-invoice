// Getting a saved invoice or receipt out of the app: its PDF, made by the
// server when it can, or made in this browser from the same design when the
// server cannot (for example while its PDF engine is down: 503).

import { downloadBlob, request } from "./api.js";
import { getCustomerSig } from "./customerSignature.js";
import { signatureSrc, sigShownForDoc, withSignatures } from "./signature.js";

/** Errors that mean "the server could not make the PDF", not "you may not". */
const serverCannot = (e) =>
  !e?.status || e.status >= 500 || e.status === 404 || e.status === 405 || e.code === "pdf_unavailable";

/**
 * The server-made HTML of a saved document (the HTML its PDF uses), with
 * the signatures added if the server left them out, and the customer's
 * signature kept on this device (see withSignatures).
 */
async function previewHtml(kind, doc, business) {
  const text = await request(`/${kind}s/${doc.id}/preview/`, { as: "text" });
  let html = text;
  if (/^\s*\{/.test(text)) {
    try {
      const j = JSON.parse(text);
      html = j?.html ?? j?.content ?? "";
    } catch {
      /* plain HTML after all */
    }
  }
  if (!business) return html;
  const [src, custSig] = await Promise.all([
    signatureSrc(business.signature_url),
    getCustomerSig(kind, doc.id),
  ]);
  return withSignatures(html, business, sigShownForDoc(business, doc), src, custSig);
}

/** "INV-0001.pdf" */
export const pdfName = (kind, doc) => `${doc?.number || kind}.pdf`;

/**
 * PDF Blob of a saved invoice or receipt. kind: "invoice" | "receipt".
 * `html`: the document's HTML when the page already has it (the editor's
 * preview), so the browser copy matches what is on screen.
 */
export async function docPdf(kind, doc, html, business) {
  // The server's PDF cannot have the customer's signature kept on this
  // device: with one, the PDF is always made here.
  let failed = null;
  if (!(await getCustomerSig(kind, doc.id))) {
    try {
      return await request(`/${kind}s/${doc.id}/pdf/`, { as: "blob" });
    } catch (e) {
      if (!serverCannot(e)) throw e;
      failed = e;
    }
  }
  const src = html || (await previewHtml(kind, doc, business).catch(() => ""));
  if (!src) throw failed || new Error("The document could not be drawn.");
  const { htmlPdfInBrowser } = await import("./browserPdf.js");
  return htmlPdfInBrowser(src, doc.number || kind);
}

/** Downloads the PDF (see docPdf). */
export async function downloadDoc(kind, doc, html, business) {
  downloadBlob(await docPdf(kind, doc, html, business), pdfName(kind, doc));
}

/** "RCT-0001.png" */
export const imageName = (kind, doc) => `${doc?.number || kind}.png`;

/**
 * A picture (PNG Blob) of a saved invoice or receipt, made in this browser
 * from the same HTML as its PDF. For apps that take pictures, not PDFs
 * (Instagram, Facebook, WhatsApp Status).
 */
export async function docImage(kind, doc, html, business) {
  const src = html || (await previewHtml(kind, doc, business));
  if (!src) throw new Error("The document could not be drawn.");
  const { htmlImageInBrowser } = await import("./browserPdf.js");
  return htmlImageInBrowser(src);
}

/** Whether this browser can hand a file of this type to other apps (phones: WhatsApp, Instagram…). */
export const canShareType = (type, name) => {
  try {
    const probe = new File([new Blob(["x"])], name, { type });
    return Boolean(navigator.canShare?.({ files: [probe] }));
  } catch {
    return false;
  }
};

/** Whether this browser can hand a PDF to another app (phones: WhatsApp, Gmail…). */
export const canShareFiles = () => canShareType("application/pdf", "x.pdf");

/**
 * The customer's number as WhatsApp wants it (country code, digits only), or
 * "" when we cannot tell the country. "0803…" counts as Nigerian for naira
 * documents.
 */
export function whatsappNumber(phone, currency) {
  const raw = String(phone || "").trim();
  const d = raw.replace(/\D/g, "");
  if (!d) return "";
  if (raw.startsWith("+")) return d.length >= 8 ? d : "";
  if (d.startsWith("00")) return d.slice(2);
  if (d.startsWith("0") && d.length === 11 && currency === "NGN") return `234${d.slice(1)}`;
  return d.length >= 11 && !d.startsWith("0") ? d : "";
}

/** Opens WhatsApp (app, desktop or web) with the message typed, to `number` if given. */
export const whatsappLink = (number, text) =>
  `https://wa.me/${number || ""}?text=${encodeURIComponent(text)}`;

/** Short message for chats: "Hello Ada, here is your receipt RCT-0001 for ₦15,000 from Ada Designs. …" */
export function chatText({ kind, number, customer, amount, due, business }) {
  const hello = `Hello${customer ? ` ${customer}` : ""},`;
  const from = business ? ` from ${business}` : "";
  const dueText = due
    ? `, due ${new Date(`${due}T00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
    : "";
  const body =
    kind === "receipt"
      ? `here is your receipt ${number || ""}${amount ? ` for ${amount}` : ""}${from}. Thank you for your payment!`
      : `here is invoice ${number || ""}${amount ? ` for ${amount}` : ""}${from}${dueText}. Thank you!`;
  return `${hello} ${body}`.replace(/ +/g, " ").replace(/ \./g, ".").trim();
}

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
