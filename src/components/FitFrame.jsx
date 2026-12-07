import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

const WIDE = "(min-width: 1280px)"; // Tailwind `xl`: preview sits beside the form

/**
 * Shows a server-made document (the HTML the PDF uses) in an iframe that
 * always fits its column:
 * - When the document is wider than the column (A4 layouts on phones), it is
 *   drawn at its own width and scaled down, so nothing is cut off and nothing
 *   scrolls sideways.
 * - Below `xl`, where the preview has its own tab, the frame is as tall as the
 *   document, so the page scrolls instead of a small box inside it.
 * - From `xl` up it keeps the `fixedClassName` height and scrolls inside.
 *
 * `ref` gives the <iframe> itself (for printing).
 */
export default function FitFrame({
  ref,
  html,
  title,
  id,
  fixedClassName = "h-[75vh] min-h-[560px]",
  className = "",
}) {
  const box = useRef(null);
  const frame = useRef(null);
  const [fit, setFit] = useState(null); // { w, s, h, auto, boxH }
  useImperativeHandle(ref, () => frame.current, []);

  const measure = useCallback(() => {
    const wrap = box.current;
    const f = frame.current;
    const doc = f?.contentDocument?.documentElement;
    if (!wrap || !f || !doc) return;
    const cw = wrap.clientWidth;
    if (!cw) return; // on the hidden tab: measured again when it shows

    // The document's own width: lay it out at the column width and see
    // whether anything sticks out.
    f.style.transform = "none";
    f.style.width = `${cw}px`;
    const w = Math.max(cw, doc.scrollWidth);
    const s = Math.min(1, cw / w);
    f.style.width = `${w}px`;

    const auto = !window.matchMedia?.(WIDE).matches;
    let h = 0;
    if (auto) {
      f.style.height = "1px"; // so scrollHeight is the content, not the frame
      h = doc.scrollHeight;
      f.style.height = `${h}px`;
    }
    f.style.transform = s < 1 ? `scale(${s})` : "none";
    const boxH = wrap.clientHeight;
    setFit((p) =>
      p && p.w === w && p.s === s && p.h === h && p.auto === auto && p.boxH === boxH
        ? p
        : { w, s, h, auto, boxH },
    );
  }, []);

  useEffect(() => {
    const wrap = box.current;
    if (!wrap) return undefined;
    const ro = new ResizeObserver(() => measure());
    ro.observe(wrap);
    const mq = window.matchMedia?.(WIDE);
    mq?.addEventListener?.("change", measure);
    return () => {
      ro.disconnect();
      mq?.removeEventListener?.("change", measure);
    };
  }, [measure]);

  const onLoad = () => {
    measure();
    // Web fonts can change the height after load.
    frame.current?.contentDocument?.fonts?.ready?.then(measure);
  };

  const auto = fit?.auto;
  const frameStyle = fit
    ? {
        width: fit.w,
        height: auto ? fit.h : Math.ceil(fit.boxH / fit.s),
        transform: fit.s < 1 ? `scale(${fit.s})` : "none",
        transformOrigin: "0 0",
      }
    : { width: "100%", height: "100%" };

  return (
    <div
      ref={box}
      className={`paper w-full overflow-hidden rounded-xl border border-line bg-white shadow-[0_12px_32px_rgba(16,24,40,0.10)] ${
        auto ? "" : fixedClassName
      } ${className}`}
      style={auto ? { height: Math.ceil(fit.h * fit.s) } : undefined}
    >
      <iframe
        ref={frame}
        id={id}
        title={title}
        srcDoc={html}
        sandbox="allow-same-origin allow-modals"
        scrolling={auto ? "no" : undefined}
        onLoad={onLoad}
        className="block border-0 bg-white"
        style={frameStyle}
      />
    </div>
  );
}
