// The customer's signature on one invoice or receipt: a picture of it (a
// data: link) and the day it was signed ("2026-12-28").
//
// The server cannot store it on documents yet (it refuses template options
// it does not know), so it is kept in this browser, per document, and added
// to the document's HTML by withSignatures (signature.js) for the preview,
// the PDF made here, the picture and the printout.

const DB_NAME = "harq";
const STORE = "customerSignatures";
const LS = "hq_cust_sig:";
const keyOf = (kind, id) => `${kind}:${id}`;

let opening = null;
function db() {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("No IndexedDB"));
  if (!opening) {
    opening = new Promise((ok, bad) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => bad(r.error);
      r.onblocked = () => bad(new Error("IndexedDB blocked"));
    });
    opening.catch(() => {
      opening = null;
    });
  }
  return opening;
}

async function run(mode, use) {
  const d = await db();
  return new Promise((ok, bad) => {
    const tx = d.transaction(STORE, mode);
    const req = use(tx.objectStore(STORE));
    tx.oncomplete = () => ok(req.result);
    tx.onerror = () => bad(tx.error);
    tx.onabort = () => bad(tx.error);
  });
}

/** { pic, date } when `v` is a usable customer signature, else null. */
const clean = (v) =>
  v && typeof v === "object" && typeof v.pic === "string" && /^data:image\//i.test(v.pic)
    ? { pic: v.pic, date: typeof v.date === "string" ? v.date : "" }
    : null;

/** The customer's signature kept for this document, or null. */
export async function getCustomerSig(kind, id) {
  if (!id) return null;
  try {
    const v = clean(await run("readonly", (s) => s.get(keyOf(kind, id))));
    if (v) return v;
  } catch {
    /* no IndexedDB here: see localStorage below */
  }
  try {
    return clean(JSON.parse(localStorage.getItem(LS + keyOf(kind, id)) || "null"));
  } catch {
    return null;
  }
}

/** Keeps (or with null, forgets) the customer's signature for this document. */
export async function setCustomerSig(kind, id, value) {
  if (!id) return;
  const k = keyOf(kind, id);
  const v = clean(value);
  try {
    await run("readwrite", (s) => (v ? s.put(v, k) : s.delete(k)));
    try {
      localStorage.removeItem(LS + k);
    } catch {
      /* nothing kept there */
    }
    return;
  } catch {
    /* no IndexedDB here: try localStorage */
  }
  try {
    if (v) localStorage.setItem(LS + k, JSON.stringify(v));
    else localStorage.removeItem(LS + k);
  } catch {
    throw new Error(
      "This browser could not keep the customer's signature (its storage is full or blocked).",
    );
  }
}

/** Today in this device's time zone, as "2026-12-28". */
export function todayIso() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** A File or Blob as a data: link. */
export const fileToDataUrl = (file) =>
  new Promise((ok, bad) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => bad(new Error("The picture could not be read. Please try again."));
    r.readAsDataURL(file);
  });
