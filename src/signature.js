// Signature switches on an invoice or receipt.
//
// In an editor's form, `sig` is { own, cust }: true or false when set on
// this document, null to follow the business's Settings. It is only there
// when the server supports signatures (it sends signature_url on the
// business, and show_signature on documents); otherwise it is undefined
// and nothing about signatures is shown or sent.

const yes = (v) => v === true || v === "true" || v === "True";
const no = (v) => v === false || v === "false" || v === "False";
const tri = (v) => (yes(v) ? true : no(v) ? false : null);

/** The server can store a signature for this business. */
export const sigSupported = (business) =>
  !!business && typeof business === "object" && "signature_url" in business;

// Whether the server also stores the switches on each invoice and receipt.
// A server can support signatures on the business before it does on
// documents; it is known once a saved document comes back with the keys,
// and remembered so new documents get the switches too.
const DOC_KEY = "hq_doc_sig";
const hasDocKeys = (doc) => "show_signature" in doc || "show_customer_signature" in doc;
const docSupportKnown = () => {
  try {
    return localStorage.getItem(DOC_KEY) === "1";
  } catch {
    return false;
  }
};

/** `sig` for a new document: follow Settings (only if documents can store it). */
export const sigNew = (business) =>
  sigSupported(business) && docSupportKnown() ? { own: null, cust: null } : undefined;

/** `sig` from a document the server sent (and note whether documents have it). */
export function sigFromDoc(doc) {
  if (!doc || typeof doc !== "object") return undefined;
  const has = hasDocKeys(doc);
  try {
    localStorage.setItem(DOC_KEY, has ? "1" : "0");
  } catch {
    /* storage blocked: new documents just show the summary */
  }
  return has ? { own: tri(doc.show_signature), cust: tri(doc.show_customer_signature) } : undefined;
}

/**
 * Request fields for `sig` (none when signatures are not supported).
 * Always true or false, never null: what the switches show, with "follow
 * Settings" filled in from the business. A server may read null as "no".
 */
export const sigFields = (sig, business) => {
  if (!sig) return {};
  const shown = sigShown(business, sig);
  return { show_signature: shown.own, show_customer_signature: shown.cust };
};

/** What will print: the document's own choice, else the business setting. */
export const sigShown = (business, sig) => ({
  own: !!business?.signature_url && (sig?.own ?? !no(business?.show_signature)),
  cust: sig?.cust ?? yes(business?.show_customer_signature),
});
