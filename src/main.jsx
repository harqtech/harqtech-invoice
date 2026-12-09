import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { startReveal } from "./motion.js";

startReveal();

// Public pages arrive already drawn (scripts/prerender.mjs). Fetch that page's
// code first, so the saved page is swapped for the live one in one step,
// without a "Loading…" flash in between.
const root = document.getElementById("root");
const ready = root.firstChild ? App.preloadPage(window.location.pathname) : Promise.resolve();
ready.finally(() => createRoot(root).render(<App />));
