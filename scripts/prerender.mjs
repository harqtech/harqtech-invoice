// Runs after `vite build` (see "build" in package.json). Saves every public
// page as a finished HTML file in dist/, with its own text, title,
// description and address, so Google, Bing and WhatsApp/X/Facebook link
// previews see the real page without running JavaScript. The site still
// starts in the browser as before and replaces the saved page with the live one.
//
// dist/spa.html keeps the empty page for everything else (sign in, the app,
// admin): vercel.json sends unknown addresses there.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)), "..");
const dist = join(root, "dist");
const ssr = join(root, "dist-ssr");

const { render, ROUTES } = await import(pathToFileURL(join(ssr, "entry-server.js")).href);
const shell = readFileSync(join(dist, "index.html"), "utf8");
writeFileSync(join(dist, "spa.html"), shell);

const attr = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Replaces exactly one match of `pattern` in `html`, or stops the build. */
function swap(html, pattern, value, what, url) {
  if (!pattern.test(html)) throw new Error(`prerender ${url}: ${what} not found in index.html`);
  return html.replace(pattern, value);
}

function fill(url, body, meta) {
  let html = shell;
  html = swap(html, /<title>[^<]*<\/title>/, () => `<title>${attr(meta.title)}</title>`, "<title>", url);
  for (const [key, value] of [
    ['name="description"', meta.description],
    ['property="og:title"', meta.title],
    ['property="og:description"', meta.description],
    ['property="og:url"', meta.url],
  ]) {
    const re = new RegExp(`(<meta\\s+${key}\\s+content=")[^"]*(")`);
    html = swap(html, re, (_, a, b) => a + attr(value) + b, key, url);
  }
  html = swap(html, /(<link rel="canonical" href=")[^"]*(")/, (_, a, b) => a + attr(meta.url) + b, "canonical", url);
  html = swap(html, /<div id="root"><\/div>/, () => `<div id="root">${body}</div>`, "#root", url);
  return html;
}

let count = 0;
for (const url of ROUTES) {
  const { html, meta } = await render(url);
  if (!html.trim()) throw new Error(`prerender ${url}: the page drew nothing`);
  const file = url === "/" ? join(dist, "index.html") : join(dist, url, "index.html");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, fill(url, html, meta));
  count++;
}
rmSync(ssr, { recursive: true, force: true });
console.log(`prerender: saved ${count} public pages as HTML`);
process.exit(0);
