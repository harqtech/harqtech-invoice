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

/** What a preview request asked for (its show_* fields, else Settings). */
export const sigShownForBody = (business, body) =>
  body && typeof body === "object" && "show_signature" in body
    ? {
        own: !!business?.signature_url && body.show_signature === true,
        cust: body.show_customer_signature === true,
      }
    : sigShown(business, undefined);

/** What will print for a saved document (as sigShown; notes nothing). */
export const sigShownForDoc = (business, doc) =>
  sigShown(
    business,
    doc && typeof doc === "object" && hasDocKeys(doc)
      ? { own: tri(doc.show_signature), cust: tri(doc.show_customer_signature) }
      : undefined,
  );

// ---------------------------------------------------------------------------
// Adding the signatures to the server's HTML of a document.
//
// The server's templates may leave the signature out even when it was asked
// for. The HTML for the preview, the browser-made PDF, the picture and the
// printout all pass through here: whatever is wanted but missing is added at
// the bottom of the page. What the server already printed is left alone, so
// nothing shows twice once its templates print signatures themselves.

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const MARK = "hq-signatures";

/** The server's HTML already shows the business's signature picture. */
function hasOwnSignature(doc, url) {
  const tail = (url.split("?")[0].split("/").pop() || "").replace(/\.[a-z0-9]+$/i, "");
  const inText = /authori[sz]ed\s+signature/i.test(doc.body.textContent || "");
  return (
    inText ||
    [...doc.images].some((img) => {
      const src = img.getAttribute("src") || "";
      const tag = `${img.getAttribute("alt") || ""} ${img.className || ""} ${img.id || ""}`;
      return src === url || (tail.length > 5 && src.includes(tail)) || /signature/i.test(`${tag} ${src}`);
    })
  );
}

/** Element whose own text is the "Made with Harqtech Invoice" line. */
const isBrand = (el) =>
  /^(made|created|generated|powered)\s+(with|by|using)\b/i.test((el.textContent || "").trim()) &&
  (el.textContent || "").trim().length < 80;

/**
 * Where the signatures go: the end of the page (the innermost element that
 * holds nearly all of the document), above a "Made with…" line if there is one.
 */
function placeSignatures(body, block) {
  const total = (body.textContent || "").replace(/\s+/g, "").length || 1;
  const tables = [...body.querySelectorAll("table")];
  const main = tables.sort((a, b) => b.rows.length - a.rows.length)[0];
  let box = body;
  for (let el = main?.parentElement; el && el !== body; el = el.parentElement) {
    if ((el.textContent || "").replace(/\s+/g, "").length >= total * 0.85) {
      box = el;
      break;
    }
  }
  const brand = [...box.querySelectorAll("*")].find(isBrand);
  let before = brand || null;
  while (before && before.parentElement !== box) before = before.parentElement;
  box.insertBefore(block, before);
}

/**
 * `html` with the signatures added where they are wanted and missing.
 * `show`: { own, cust } (see sigShown). Returns `html` unchanged when nothing
 * is missing, or when it cannot be read.
 */
export function withSignatures(html, business, show) {
  const url = business?.signature_url || "";
  const own = !!(show?.own && url);
  const cust = !!show?.cust;
  if (!html || typeof html !== "string" || (!own && !cust) || typeof DOMParser === "undefined") return html;
  let doc;
  try {
    doc = new DOMParser().parseFromString(html, "text/html");
  } catch {
    return html;
  }
  if (!doc?.body || doc.querySelector(`.${MARK}`)) return html;
  const needOwn = own && !hasOwnSignature(doc, url);
  const needCust = cust && !/customer[\u2019']?s?\s+signature/i.test(doc.body.textContent || "");
  if (!needOwn && !needCust) return html;

  const line = (inner, label) =>
    `<div style="flex:0 1 210px;min-width:120px"><div style="height:62px;display:flex;align-items:flex-end">${inner}</div><div style="border-top:1px solid #111827;margin-top:4px;padding-top:6px">${label}</div></div>`;
  const name = (business?.signature_name || "").trim();
  const mine = needOwn
    ? line(
        `<img src="${esc(url)}" alt="Signature" style="display:block;max-height:58px;max-width:200px;object-fit:contain">`,
        `Authorised signature${name ? `<br><strong style="color:#111827">${esc(name)}</strong>` : ""}`,
      )
    : "<div></div>";
  const theirs = needCust
    ? `<div style="display:flex;gap:24px;flex:0 1 auto">${line("", "Customer signature")}${line("", "Date")}</div>`
    : "";
  const block = doc.createElement("div");
  block.className = MARK;
  block.setAttribute(
    "style",
    "display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:24px 40px;margin-top:40px;break-inside:avoid;page-break-inside:avoid;font-size:12px;line-height:1.4;color:#374151",
  );
  block.innerHTML = mine + theirs;
  placeSignatures(doc.body, block);
  const out = doc.documentElement.outerHTML;
  return /^\s*<!doctype/i.test(html) ? `<!doctype html>\n${out}` : out;
}
