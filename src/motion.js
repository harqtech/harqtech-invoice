// Site-wide motion.
//
// Scroll reveal: give an element data-reveal (optionally "left", "right" or
// "zoom", and style={{ "--d": 120 }} for a delay in ms) and it fades and
// rises into place the first time it scrolls into view. Content is only
// hidden once this script runs, so without JavaScript (or for people who ask
// their device for less motion) everything simply shows.

import { useEffect } from "react";

const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Starts scroll reveal for the whole site. Call once, before the first render. */
export function startReveal() {
  if (typeof window === "undefined" || !("IntersectionObserver" in window) || reduced()) return;
  document.documentElement.classList.add("reveal-on");

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target;
        io.unobserve(el);
        el.setAttribute("data-shown", "");
        // Once it has arrived, hand the element back to its normal styles
        // (so hover effects are not slowed by the reveal's delay).
        const delay = parseFloat(getComputedStyle(el).getPropertyValue("--d")) || 0;
        setTimeout(() => {
          el.removeAttribute("data-reveal");
          el.removeAttribute("data-shown");
        }, delay + 900);
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  );

  // Watch new elements as pages change (batched to one scan per frame).
  let queued = false;
  const scan = () => {
    queued = false;
    document.querySelectorAll("[data-reveal]:not([data-watched])").forEach((el) => {
      el.setAttribute("data-watched", "");
      io.observe(el);
    });
  };
  const queue = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(scan);
  };
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  queue();

  // Printing shows everything.
  window.addEventListener("beforeprint", () =>
    document.querySelectorAll("[data-reveal]").forEach((el) => el.setAttribute("data-shown", "")),
  );
}

/**
 * Fades a layout's content in when the page inside it changes (the sidebar
 * stays still). Moves with `top`, not transform, so fixed bars inside the
 * page keep their place during the fade.
 */
export function usePageFade(ref, key) {
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || !el.animate) return;
    el.animate(
      [
        { opacity: 0, top: "10px" },
        { opacity: 1, top: "0px" },
      ],
      { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [ref, key]);
}
