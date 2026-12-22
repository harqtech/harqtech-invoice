// Logo pictures are tidied in the browser before upload: any picture the
// browser can open becomes a PNG (keeps transparency) or JPG at most 800px
// on its longest side, so big phone photos and odd formats upload fine.

const MAX_SIDE = 800;
const MAX_BYTES = 2 * 1024 * 1024;

class LogoError extends Error {
  constructor(message) {
    super(message);
    this.code = "logo_invalid";
  }
}

/** Opens a picture file; resolves to something a canvas can draw. */
async function open(file) {
  if (window.createImageBitmap) {
    try {
      return await createImageBitmap(file);
    } catch {
      /* fall back to <img>, which opens SVG and some formats bitmap cannot */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // The canvas copy happens right after decode, so the URL can go once drawn.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

const toBlob = (canvas, type, quality) =>
  new Promise((done) => canvas.toBlob(done, type, quality));

/**
 * A logo file ready to upload: a PNG or JPG File, at most 800px wide or
 * tall. Throws an Error with a plain message when the file cannot be used.
 */
export async function prepareLogo(file) {
  if (!file) throw new LogoError("Choose a picture first.");
  if (file.type && !file.type.startsWith("image/"))
    throw new LogoError("That file is not a picture. Choose a PNG or JPG of your logo.");
  if (file.size > 20 * 1024 * 1024)
    throw new LogoError("That picture is very large. Choose one under 20 MB.");

  let pic;
  try {
    pic = await open(file);
  } catch {
    throw new LogoError("This picture format cannot be opened here. Save your logo as a PNG or JPG and try again.");
  }
  const w = pic.width || pic.naturalWidth;
  const h = pic.height || pic.naturalHeight;
  if (!w || !h) throw new LogoError("This picture appears to be empty. Choose another one.");

  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  // Keep transparency for PNG, SVG, GIF and WebP logos; JPGs get white behind.
  const clear = /png|svg|gif|webp/i.test(file.type || file.name || "");
  if (!clear) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(pic, 0, 0, canvas.width, canvas.height);
  pic.close?.();

  const type = clear ? "image/png" : "image/jpeg";
  let blob = await toBlob(canvas, type, 0.9);
  if (blob && blob.size > MAX_BYTES && type === "image/png") blob = await toBlob(canvas, "image/jpeg", 0.88);
  if (!blob) throw new LogoError("The picture could not be prepared. Try a PNG or JPG.");
  if (blob.size > MAX_BYTES) throw new LogoError("The logo is still too large after shrinking it. Try a simpler picture.");
  const ext = blob.type === "image/png" ? "png" : "jpg";
  return new File([blob], `logo.${ext}`, { type: blob.type });
}

/* ---------- Signatures ---------- */

// A signature is saved as a PNG with a see-through background, cropped to
// the ink and at most 600 x 200 px, so it sits neatly on any template.
const SIG_W = 600;
const SIG_H = 200;
// Pictures are worked on at up to this size (big phone photos are slow).
const SIG_WORK = 1400;

class SignatureError extends Error {
  constructor(message) {
    super(message);
    this.code = "signature_invalid";
  }
}

const luma = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

/**
 * Makes the paper see-through. Each pixel is compared with the paper around
 * it (the average light level nearby), so shadows and uneven light in a
 * phone photo vanish too; only marks clearly darker than their surroundings
 * (the ink) stay, with soft edges. Skipped when the picture already has a
 * see-through background, or is dark all over.
 */
function clearPaper(ctx, w, h) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const n = w * h;
  const L = new Float32Array(n);
  let seeThrough = 0;
  let sum = 0;
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    if (d[i + 3] < 250) seeThrough++;
    L[p] = luma(d, i);
    sum += L[p];
  }
  if (seeThrough > n * 0.05 || sum / n < 110) return;

  // Running totals, so the average of any box is four look-ups.
  const W = w + 1;
  const S = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += L[y * w + x];
      S[(y + 1) * W + x + 1] = S[y * W + x + 1] + row;
    }
  }
  const r = Math.max(8, Math.round(Math.max(w, h) / 16));
  const FADE_FROM = 14; // this much darker than nearby paper: may be ink
  const SURE_AT = 48; // this much darker: surely ink, not a speck or shadow
  // How much darker than its paper each pixel is, and that paper's light level.
  const D = new Float32Array(n);
  const M = new Float32Array(n);
  const hist = new Uint32Array(256);
  let inked = 0;
  for (let y = 0; y < h; y++) {
    const ya = Math.max(0, y - r);
    const yb = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const xa = Math.max(0, x - r);
      const xb = Math.min(w, x + r + 1);
      const box = S[yb * W + xb] - S[ya * W + xb] - S[yb * W + xa] + S[ya * W + xa];
      const p = y * w + x;
      M[p] = box / ((yb - ya) * (xb - xa));
      D[p] = M[p] - L[p];
      if (D[p] >= SURE_AT) {
        hist[Math.min(255, Math.round(D[p]))]++;
        inked++;
      }
    }
  }
  // Solid ink: as dark as 60% of the sure-ink pixels. Paler pixels are the
  // stroke's soft edges, only partly covered by ink.
  let solid = 255;
  for (let v = 0, seen = 0; v < 256 && inked; v++) {
    seen += hist[v];
    if (seen >= inked * 0.4) {
      solid = v;
      break;
    }
  }
  solid = Math.max(solid, SURE_AT);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const diff = D[p];
    const sure = diff <= FADE_FROM ? 0 : diff >= SURE_AT ? 1 : (diff - FADE_FROM) / (SURE_AT - FADE_FROM);
    if (!sure) {
      d[i + 3] = 0;
      continue;
    }
    const cover = Math.min(1, diff / solid);
    // Take the paper's light out of edge pixels, so they are ink-coloured
    // and leave no pale outline on dark or coloured templates.
    if (cover < 1) {
      const paper = (1 - cover) * M[p];
      for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, Math.round((d[i + c] - paper) / cover)));
    }
    d[i + 3] = Math.round(d[i + 3] * sure * cover);
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * The signature cropped to its ink (with a little space around it) and
 * shrunk to fit 600 x 200. Returns null when there is no ink at all.
 */
export function cropSignature(source) {
  const w = source.width;
  const h = source.height;
  const d = source.getContext("2d").getImageData(0, 0, w, h).data;
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 24) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.04) + 4;
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(w - 1, x1 + pad);
  y1 = Math.min(h - 1, y1 + pad);
  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;
  const scale = Math.min(1, SIG_W / cw, SIG_H / ch);
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(cw * scale));
  out.height = Math.max(1, Math.round(ch * scale));
  const octx = out.getContext("2d");
  octx.imageSmoothingQuality = "high";
  octx.drawImage(source, x0, y0, cw, ch, 0, 0, out.width, out.height);
  return out;
}

/** A canvas holding a signature, as a PNG File ready to upload. */
export async function signatureFile(canvas) {
  const blob = await toBlob(canvas, "image/png");
  if (!blob) throw new SignatureError("The signature could not be prepared. Please try again.");
  if (blob.size > MAX_BYTES) throw new SignatureError("The signature is too large. Try a simpler picture.");
  return new File([blob], "signature.png", { type: "image/png" });
}

/**
 * A photo or scan of a signature, ready to upload: the paper made
 * see-through, cropped to the ink, PNG. Throws an Error with a plain
 * message when the picture cannot be used.
 */
export async function prepareSignature(file) {
  if (!file) throw new SignatureError("Choose a picture first.");
  if (file.type && !file.type.startsWith("image/"))
    throw new SignatureError("That file is not a picture. Choose a photo or scan of your signature.");
  if (file.size > 20 * 1024 * 1024)
    throw new SignatureError("That picture is very large. Choose one under 20 MB.");

  let pic;
  try {
    pic = await open(file);
  } catch {
    throw new SignatureError("This picture format cannot be opened here. Save it as a PNG or JPG and try again.");
  }
  const w = pic.width || pic.naturalWidth;
  const h = pic.height || pic.naturalHeight;
  if (!w || !h) throw new SignatureError("This picture appears to be empty. Choose another one.");

  const scale = Math.min(1, SIG_WORK / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(pic, 0, 0, canvas.width, canvas.height);
  pic.close?.();

  clearPaper(ctx, canvas.width, canvas.height);
  const cropped = cropSignature(canvas);
  if (!cropped)
    throw new SignatureError(
      "No signature was found in this picture. Sign on plain white paper with a dark pen, and take the photo in good light.",
    );
  return signatureFile(cropped);
}
