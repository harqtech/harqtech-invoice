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
// Putting the signatures into the server's HTML of a document.
//
// The server's templates may leave the signature out even when it was asked
// for, or print the line for it with a picture the browser cannot open. The
// HTML for the preview, the browser-made PDF, the picture and the printout
// all pass through here:
//  - a signature picture the server printed is pointed at the real picture;
//  - a signature line the server printed without a picture gets the picture;
//  - otherwise the signature (and the customer lines, if wanted and missing)
//    are added at the bottom of the page.
//  - the customer's signature, when one was added to the document, goes on
//    the customer's line and the date it was signed on the Date line.

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const MARK = "hq-signatures";
const IMG_MARK = "hq-signature-img";
const CUST_MARK = "hq-customer-signature";
const DATE_MARK = "hq-customer-date";

// The picture as a data: link, so it shows wherever the HTML is drawn
// (preview frame, PDF, picture) without fetching it again. Kept per link.
const dataLinks = new Map();

/**
 * Promise of a link to the signature picture that always opens: a data: link
 * when the picture can be read, else `url` itself.
 */
export function signatureSrc(url) {
  if (!url || typeof fetch === "undefined" || /^data:/i.test(url)) return Promise.resolve(url || "");
  if (!dataLinks.has(url)) {
    const read = (async () => {
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = setTimeout(() => ctrl?.abort(), 6000);
      try {
        const res = await fetch(url, { mode: "cors", credentials: "omit", signal: ctrl?.signal });
        const blob = res.ok ? await res.blob() : null;
        if (!blob || !/^image\//i.test(blob.type) || blob.size > 3_000_000) return url;
        return await new Promise((done) => {
          const r = new FileReader();
          r.onload = () => done(typeof r.result === "string" ? r.result : url);
          r.onerror = () => done(url);
          r.readAsDataURL(blob);
        });
      } catch {
        return url;
      } finally {
        clearTimeout(timer);
      }
    })();
    dataLinks.set(url, read);
    // A failed read is tried again next time.
    read.then((v) => v === url && dataLinks.delete(url));
  }
  return dataLinks.get(url);
}

const tailOf = (url) => (url.split("?")[0].split("/").pop() || "").replace(/\.[a-z0-9]+$/i, "");

/** Pictures in the server's HTML that are the business's signature. */
function signatureImages(doc, url) {
  const tail = tailOf(url);
  return [...doc.images].filter((img) => {
    if (img.closest(`.${MARK}`)) return false;
    const src = img.getAttribute("src") || "";
    const tag = `${img.getAttribute("alt") || ""} ${img.className || ""} ${img.id || ""}`;
    if (/customer/i.test(tag)) return false;
    return src === url || (tail.length > 5 && src.includes(tail)) || /signature/i.test(`${tag} ${src}`);
  });
}


const OWN_LABEL = /authori[sz]ed\s+signat|signed\s+by|^\s*(business\s+|owner'?s?\s+)?signature\s*:?\s*$/i;
const CUST_LABEL = /customer[\u2019']?s?\s+signature|signature\s+of\s+(the\s+)?customer|^\s*received\s+by\s*:?\s*$/i;
const DATE_LABEL = /^\s*(date|date\s+signed|signed\s+on)\s*:?\s*$/i;
const TABLEY = /^(TR|TBODY|THEAD|TFOOT|TABLE|UL|OL|DL)$/;

/** The smallest element inside `within` whose text matches `re` (and not `not`). */
function labelIn(within, re, not) {
  let best = null;
  for (const el of within.querySelectorAll("*")) {
    const t = (el.textContent || "").trim();
    if (t.length > 60 || !re.test(t) || (not && not.test(t))) continue;
    if (!best || best.contains(el)) best = el;
  }
  return best;
}

/** The "Date" label that goes with the customer's line: the nearest one around it. */
function dateLabelNear(label) {
  let box = label.parentElement;
  for (let i = 0; box && i < 4; i++, box = box.parentElement) {
    if ((box.textContent || "").trim().length > 300) break;
    const found = labelIn(box, DATE_LABEL);
    if (found && !label.contains(found)) return found;
  }
  return null;
}

/**
 * What is kept just above a label for the signature: "space" (a blank
 * element), "line" (a blank element drawn as a line), or "" (nothing).
 */
function slotAbove(label) {
  const prev = label.previousElementSibling;
  if (!prev || (prev.textContent || "").trim() || prev.querySelector("img, svg, canvas")) return "";
  if (prev.tagName === "HR" || /border/i.test(prev.getAttribute("style") || "")) return "line";
  return /^(BR|IMG|INPUT|TD|TH|TR)$/.test(prev.tagName) ? "" : "space";
}

/**
 * Puts `node` (a signature picture) on the line labelled `label`: into the
 * blank space kept above the label, else above the line drawn there, else at
 * the top of the label's small box, else inside the label itself (when its
 * box is a table row or also holds other lines: `other`), else just before
 * the label.
 */
function putOnLine(doc, label, node, other) {
  const box = label.parentElement;
  const boxText = (box?.textContent || "").trim();
  const slot = slotAbove(label);
  if (slot === "space") label.previousElementSibling.appendChild(node);
  else if (slot === "line") box.insertBefore(node, label.previousElementSibling);
  else if (!box || TABLEY.test(box.tagName) || other.test(boxText)) label.insertBefore(node, label.firstChild);
  else if (box !== doc.body && boxText.length < 140) box.insertBefore(node, box.firstChild);
  else box.insertBefore(node, label);
}

/** Writes the signing date on the "Date" line labelled `label`. */
function putDate(doc, label, text) {
  const span = doc.createElement("span");
  span.className = DATE_MARK;
  const slot = slotAbove(label);
  if (slot) {
    span.setAttribute("style", "display:block;font-size:12px;color:#111827;margin:0 0 4px;white-space:nowrap");
    span.textContent = text;
    if (slot === "space") label.previousElementSibling.appendChild(span);
    else label.parentElement.insertBefore(span, label.previousElementSibling);
  } else {
    // "Date:" with nothing kept for it: the date goes after the word.
    span.setAttribute("style", "white-space:nowrap");
    span.textContent = `${/:\s*$/.test(label.textContent || "") ? "" : ":"} ${text}`;
    label.appendChild(span);
  }
}

const picture = (doc, src, cls, alt) => {
  const img = doc.createElement("img");
  img.className = cls;
  img.alt = alt;
  img.setAttribute("src", src);
  img.setAttribute("style", "display:block;max-height:58px;max-width:200px;object-fit:contain;margin:0 0 4px");
  return img;
};

/** "28 Dec 2026" from "2026-12-28". */
export function signedDate(iso) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso || "") ? new Date(`${iso}T00:00`) : null;
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : String(iso || "");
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
 * `html` with the signatures put in where they are wanted (see above).
 * `show`: { own, cust } (see sigShown). `src`: the link to use for the
 * business's picture (see signatureSrc), else its signature link.
 * `custSig`: the customer's signature on this document, { pic, date }
 * (see customerSignature.js), printed on the customer's line when `show.cust`.
 * Returns `html` unchanged when nothing is needed, or when it cannot be read.
 */
export function withSignatures(html, business, show, src, custSig) {
  const url = business?.signature_url || "";
  const pic = src || url;
  const own = !!(show?.own && url);
  const cust = !!show?.cust;
  if (!html || typeof html !== "string" || (!own && !cust) || typeof DOMParser === "undefined") return html;
  let doc;
  try {
    doc = new DOMParser().parseFromString(html, "text/html");
  } catch {
    return html;
  }
  if (!doc?.body || doc.querySelector(`.${MARK}, .${IMG_MARK}, .${CUST_MARK}, .${DATE_MARK}`)) return html;
  const cpic = cust && typeof custSig?.pic === "string" ? custSig.pic : "";
  const cdate = cpic && custSig.date ? signedDate(custSig.date) : "";
  let changed = false;

  let needOwn = false;
  if (own) {
    const imgs = signatureImages(doc, url);
    if (imgs.length) {
      // The server printed the picture: make sure it opens.
      for (const img of imgs) {
        if (img.getAttribute("src") !== pic) {
          img.setAttribute("src", pic);
          img.removeAttribute("srcset");
        }
        img.classList.add(IMG_MARK);
      }
      changed = true;
    } else {
      const label = labelIn(doc.body, OWN_LABEL, /customer/i);
      if (label) {
        // The server printed the line but no picture: put the picture on it.
        putOnLine(doc, label, picture(doc, pic, IMG_MARK, "Signature"), /customer/i);
        changed = true;
      } else needOwn = true;
    }
  }

  let needCust = false;
  if (cust) {
    const label = labelIn(doc.body, CUST_LABEL);
    if (!label) needCust = true;
    else if (cpic) {
      // The server printed the customer's lines: sign them.
      putOnLine(doc, label, picture(doc, cpic, CUST_MARK, "Customer signature"), /authori[sz]ed|signed\s+by|date/i);
      if (cdate) {
        const dateLabel = dateLabelNear(label);
        if (dateLabel) putDate(doc, dateLabel, cdate);
        else {
          const d = doc.createElement("span");
          d.className = DATE_MARK;
          d.setAttribute("style", "display:block;font-size:11px;margin-top:2px;white-space:nowrap");
          d.textContent = `Date: ${cdate}`;
          label.appendChild(d);
        }
      }
      changed = true;
    }
  }

  if (needOwn || needCust) {
    const line = (inner, label) =>
      `<div style="flex:0 1 210px;min-width:120px"><div style="height:62px;display:flex;align-items:flex-end">${inner}</div><div style="border-top:1px solid #111827;margin-top:4px;padding-top:6px">${label}</div></div>`;
    const img = (cls, s, alt) =>
      `<img class="${cls}" src="${esc(s)}" alt="${alt}" style="display:block;max-height:58px;max-width:200px;object-fit:contain">`;
    const name = (business?.signature_name || "").trim();
    const mine = needOwn
      ? line(
          img(IMG_MARK, pic, "Signature"),
          `Authorised signature${name ? `<br><strong style="color:#111827">${esc(name)}</strong>` : ""}`,
        )
      : "<div></div>";
    const theirs = needCust
      ? `<div style="display:flex;gap:24px;flex:0 1 auto">${line(
          cpic ? img(CUST_MARK, cpic, "Customer signature") : "",
          "Customer signature",
        )}${line(
          cdate ? `<span class="${DATE_MARK}" style="font-size:12px;color:#111827;white-space:nowrap">${esc(cdate)}</span>` : "",
          "Date",
        )}</div>`
      : "";
    const block = doc.createElement("div");
    block.className = MARK;
    block.setAttribute(
      "style",
      "display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:24px 40px;margin-top:40px;break-inside:avoid;page-break-inside:avoid;font-size:12px;line-height:1.4;color:#374151",
    );
    block.innerHTML = mine + theirs;
    placeSignatures(doc.body, block);
    changed = true;
  }
  if (!changed) return html;
  const out = doc.documentElement.outerHTML;
  return /^\s*<!doctype/i.test(html) ? `<!doctype html>\n${out}` : out;
}
