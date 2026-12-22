import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import InvoicePreview from "./components/InvoicePreview.jsx";

// A4 in millimetres, and its width in CSS pixels at 96 dpi.
const A4_W_MM = 210;
const A4_H_MM = 297;
const PAGE_W_PX = 794;
const MARGIN_PX = 24; // added around the preview's own padding
const EDGE_MM = 12; // blank space kept at the top and bottom of every page
const PX_PER_MM = PAGE_W_PX / A4_W_MM;

/**
 * Splits the drawn invoice into A4 pages, as [start, end] in CSS pixels from
 * its top. Pages end below a table row or a block, never through one, and a
 * page with nothing on it is never added. `blocks`: the elements a page may
 * end below (default: the sheet's blocks and every table row).
 */
function pageRanges(host, blocks) {
  const top = host.getBoundingClientRect().top;
  const sheet = host.firstElementChild;
  const breaks = (blocks || [...(sheet ? sheet.children : []), ...host.querySelectorAll("tr")])
    .map((el) => el.getBoundingClientRect().bottom - top)
    .sort((a, b) => a - b);
  const total = host.offsetHeight;
  const contentEnd = breaks.length ? breaks[breaks.length - 1] : total;

  const pages = [];
  let start = 0;
  while (start < contentEnd - 1) {
    const room = (A4_H_MM - (pages.length ? 2 : 1) * EDGE_MM) * PX_PER_MM;
    if (start + room >= total) {
      pages.push([start, total]);
      break;
    }
    // Latest safe break that still fills at least a third of the page.
    const fit = breaks.filter((b) => b > start + room / 3 && b <= start + room);
    const end = fit.length ? fit[fit.length - 1] : start + room;
    pages.push([start, end]);
    start = end;
  }
  return pages.length ? pages : [[0, total]];
}

/**
 * Makes the free invoice's PDF in the browser, from the same layout as the
 * on-screen preview (including its "Created with Harq Invoice" footer).
 * Used when the server cannot make the PDF. Resolves to a PDF Blob.
 *
 * The PDF libraries load only when this runs, so they add nothing to the
 * first page load.
 */
/** Cuts the drawing into A4 pages (ranges in CSS px) and returns the PDF Blob. */
function canvasToPdf(jsPDF, canvas, widthPx, pages, title) {
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const scale = canvas.width / widthPx;
  pages.forEach(([start, end], i) => {
    const sy = Math.round(start * scale);
    const sh = Math.min(Math.round((end - start) * scale), canvas.height - sy);
    if (sh <= 0) return;
    const slice = document.createElement("canvas");
    slice.width = canvas.width;
    slice.height = sh;
    const ctx = slice.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, slice.width, sh);
    ctx.drawImage(canvas, 0, sy, canvas.width, sh, 0, 0, canvas.width, sh);
    if (i > 0) pdf.addPage();
    // The first page has the document's own top padding; later pages get a margin.
    const top = i === 0 ? 0 : EDGE_MM;
    pdf.addImage(slice, "PNG", 0, top, A4_W_MM, (sh * A4_W_MM) / canvas.width, undefined, "FAST");
  });
  pdf.setProperties({ title, creator: "Harqtech Invoice" });
  return pdf.output("blob");
}

export async function invoicePdfInBrowser(inv) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);

  // Draw the preview off screen at A4 width, whatever the phone's width.
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  Object.assign(host.style, {
    position: "fixed",
    left: "-10000px",
    top: "0",
    width: `${PAGE_W_PX}px`,
    padding: `${MARGIN_PX}px`,
    background: "#ffffff",
    boxSizing: "border-box",
  });
  document.body.appendChild(host);
  const root = createRoot(host);

  try {
    flushSync(() => root.render(createElement(InvoicePreview, { inv, bare: true })));
    if (document.fonts?.ready) await document.fonts.ready;

    const pages = pageRanges(host);
    const canvas = await html2canvas(host, {
      scale: 2,
      backgroundColor: "#ffffff",
      logging: false,
    });

    return canvasToPdf(jsPDF, canvas, host.offsetWidth, pages, inv.number || "Invoice");
  } finally {
    root.unmount();
    host.remove();
  }
}

/** Resolves once every picture in `doc` has loaded or failed (at most 5s each). */
const imagesReady = (doc) =>
  Promise.all(
    [...doc.images].map((img) =>
      img.complete
        ? null
        : new Promise((done) => {
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
            setTimeout(done, 5000);
          }),
    ),
  );

/**
 * Makes a PDF in the browser from the server-made HTML of an invoice or
 * receipt: the same HTML the server's own PDF uses, as shown in the editor.
 * Used when the server cannot make the PDF. Resolves to a PDF Blob.
 *
 * The HTML is drawn in a hidden frame with scripts turned off.
 */
export async function htmlPdfInBrowser(html, title = "Document") {
  const { jsPDF } = await import("jspdf");
  const { canvas, width, pages } = await drawHtml(html);
  return canvasToPdf(jsPDF, canvas, width, pages, title);
}

/**
 * A picture (PNG Blob) of an invoice or receipt from its server-made HTML,
 * for sharing where PDFs do not go: Instagram, Facebook, WhatsApp Status.
 * One tall picture, cut just below the last line of the document.
 */
export async function htmlImageInBrowser(html) {
  const { canvas, width, pages } = await drawHtml(html);
  const scale = canvas.width / width;
  const end = Math.min(canvas.height, Math.ceil((pages[pages.length - 1][1] + 32) * scale));
  const out = document.createElement("canvas");
  out.width = canvas.width;
  out.height = end;
  const ctx = out.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(canvas, 0, 0);
  const blob = await new Promise((done) => out.toBlob(done, "image/png"));
  if (!blob) throw new Error("The picture could not be made.");
  return blob;
}

/** Draws the HTML at A4 width in a hidden frame: { canvas, width, pages }. */
async function drawHtml(html) {
  const { default: html2canvas } = await import("html2canvas-pro");
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  // Same origin so it can be drawn; no allow-scripts, so nothing in it runs.
  frame.setAttribute("sandbox", "allow-same-origin");
  Object.assign(frame.style, {
    position: "fixed",
    left: "-10000px",
    top: "0",
    width: `${PAGE_W_PX}px`,
    height: "1123px",
    border: "0",
    background: "#ffffff",
  });
  const loaded = new Promise((done) => {
    frame.addEventListener("load", done, { once: true });
    setTimeout(done, 10000);
  });
  frame.srcdoc = html;
  document.body.appendChild(frame);
  try {
    await loaded;
    const doc = frame.contentDocument;
    if (!doc?.body) throw new Error("The document could not be drawn.");
    if (doc.fonts?.ready) await doc.fonts.ready;
    await imagesReady(doc);
    // Let the frame grow to the whole document so nothing is cut off.
    const page = doc.documentElement;
    frame.style.height = `${page.scrollHeight}px`;
    await new Promise((done) => requestAnimationFrame(() => done()));

    const body = doc.body;
    const blocks = [
      ...body.children,
      ...(body.firstElementChild ? body.firstElementChild.children : []),
      ...body.querySelectorAll("tr"),
    ];
    const pages = pageRanges(page, blocks);
    const drawn = await html2canvas(page, {
      scale: 2,
      backgroundColor: "#ffffff",
      logging: false,
      useCORS: true,
      windowWidth: PAGE_W_PX,
      windowHeight: page.scrollHeight,
    });
    // The drawing belongs to the frame's document, and the browser empties it
    // when the frame is removed (below), which made every page white. So copy
    // it into this page first.
    const canvas = document.createElement("canvas");
    canvas.width = drawn.width;
    canvas.height = drawn.height;
    canvas.getContext("2d").drawImage(drawn, 0, 0);
    drawn.width = drawn.height = 0; // frees its memory now, which phones need
    if (isEmpty(canvas)) throw new Error("The document could not be drawn. Please try again.");
    return { canvas, width: page.offsetWidth || PAGE_W_PX, pages };
  } finally {
    frame.remove();
  }
}

/** Whether nothing at all was drawn: a white page is drawn, so this means a failed drawing. */
function isEmpty(canvas) {
  if (!canvas.width || !canvas.height) return true;
  const probe = document.createElement("canvas");
  probe.width = probe.height = 32;
  const ctx = probe.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, 32, 32);
  const d = ctx.getImageData(0, 0, 32, 32).data;
  for (let i = 3; i < d.length; i += 4) if (d[i]) return false;
  return true;
}
