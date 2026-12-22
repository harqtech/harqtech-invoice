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

/** `sig` for a new document: follow Settings. */
export const sigNew = (business) => (sigSupported(business) ? { own: null, cust: null } : undefined);

/** `sig` from a document the server sent. */
export const sigFromDoc = (doc) =>
  doc && typeof doc === "object" && ("show_signature" in doc || "show_customer_signature" in doc)
    ? { own: tri(doc.show_signature), cust: tri(doc.show_customer_signature) }
    : undefined;

/** Request fields for `sig` (none when signatures are not supported). */
export const sigFields = (sig) =>
  sig ? { show_signature: sig.own, show_customer_signature: sig.cust } : {};

/** What will print: the document's own choice, else the business setting. */
export const sigShown = (business, sig) => ({
  own: !!business?.signature_url && (sig?.own ?? !no(business?.show_signature)),
  cust: sig?.cust ?? yes(business?.show_customer_signature),
});
