import "./polyfills.js";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { startReveal } from "./motion.js";

startReveal();

const root = document.getElementById("root");
const animations = () => (root.getAnimations ? root.getAnimations({ subtree: true }) : []);

/**
 * Public pages arrive already drawn (scripts/prerender.mjs) and start their
 * fade-ins straight away. Swap them for the live page without the visitor
 * seeing anything happen: draw it in one step, let its fade-ins carry on from
 * where the saved page had got to (instead of starting again), and keep what
 * is already on screen shown.
 */
function takeOver() {
  let started = 0;
  try {
    const times = animations().map((a) => a.startTime).filter((t) => t != null);
    started = times.length
      ? Math.min(...times)
      : (performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0);
  } catch {
    // Older browser: the page may fade in a second time, nothing worse.
  }

  const html = document.documentElement;
  html.classList.add("taking-over"); // no transitions during the swap (index.css)
  flushSync(() => createRoot(root).render(<App />));
  try {
    for (const a of animations()) a.startTime = started;
    const h = window.innerHeight;
    root.querySelectorAll("[data-reveal]").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < h && r.bottom > 0) el.setAttribute("data-shown", "");
    });
  } catch {
    // As above.
  }
  requestAnimationFrame(() => requestAnimationFrame(() => html.classList.remove("taking-over")));
}

if (root.firstChild) {
  // Fetch the page's code first, so it draws in one step (no "Loading…").
  App.preloadPage(window.location.pathname).finally(takeOver);
} else {
  createRoot(root).render(<App />);
}
