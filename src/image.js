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
