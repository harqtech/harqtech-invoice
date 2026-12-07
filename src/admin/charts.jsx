import { useState } from "react";

import { BLUE, compact } from "./analytics.js";

// Chart chrome from CSS variables (index.css) so it follows light and dark mode.
const TRACK = "var(--viz-track)"; // lighter step of the blue ramp (meter track)
const GRID = "var(--viz-grid)";
const BASE = "var(--viz-base)";
const INK2 = "var(--viz-ink2)";

/** Round axis: about four steps of 1, 2, 2.5 or 5 × 10ⁿ. */
function niceScale(max, whole) {
  if (!(max > 0)) return whole ? { top: 4, ticks: [0, 1, 2, 3, 4] } : { top: 1, ticks: [0, 0.25, 0.5, 0.75, 1] };
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  let step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  if (whole) step = Math.max(1, Math.ceil(step));
  const top = Math.ceil(max / step - 1e-9) * step;
  const ticks = [];
  for (let v = 0; v <= top + step / 1000; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return { top, ticks };
}

/** Legend for two or more series: a swatch shaped like the mark, then the name. */
export function Legend({ items }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]" style={{ color: INK2 }}>
      {items.map(([name, color]) => (
        <li key={name} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: color }} aria-hidden="true" />
          {name}
        </li>
      ))}
    </ul>
  );
}

/**
 * Column chart over time: one series, or several stacked (bottom first).
 * Hover or arrow keys show a column's numbers; "Show the numbers" lists them
 * all. cols: [{ short, long }]; series: [{ name, color, values }].
 */
export function ColumnChart({ label, cols, series, format, axisFormat = compact, detail, whole = true, height = 200, empty, unit = "day", dim }) {
  const [active, setActive] = useState(null);
  const n = cols.length;
  const totals = cols.map((_, i) => series.reduce((s, x) => s + (x.values[i] || 0), 0));
  const { top, ticks } = niceScale(Math.max(0, ...totals), whole);
  const nothing = totals.every((t) => !t);
  const step = n <= 8 ? 1 : Math.ceil(n / 6);
  const labelled = cols.map((_, i) => i).filter((i) => (n - 1 - i) % step === 0);

  const onKey = (e) => {
    const go = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (go) {
      e.preventDefault();
      setActive((a) => Math.min(n - 1, Math.max(0, (a ?? n - 1) + go)));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setActive(e.key === "Home" ? 0 : n - 1);
    } else if (e.key === "Escape") setActive(null);
  };

  return (
    <figure className={`m-0 flex flex-col gap-3 transition-opacity ${dim ? "opacity-50" : ""}`}>
      {series.length > 1 && <Legend items={series.map((s) => [s.name, s.color])} />}
      <div className="flex" style={{ height }}>
        <div className="relative w-12 shrink-0" aria-hidden="true">
          {ticks.map((v) => (
            <span
              key={v}
              className="absolute right-2 translate-y-1/2 text-[11px] tabular-nums leading-none"
              style={{ bottom: `${(v / top) * 100}%`, color: INK2 }}
            >
              {axisFormat(v)}
            </span>
          ))}
        </div>
        <div
          className="relative flex-1 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-sky-brand focus-visible:ring-offset-4"
          tabIndex={0}
          role="group"
          aria-label={`${label}. Use the left and right arrow keys to read each ${unit}.`}
          onKeyDown={onKey}
          onFocus={() => setActive((a) => a ?? n - 1)}
          onBlur={() => setActive(null)}
          onPointerLeave={() => setActive(null)}
        >
          {ticks.map((v) => (
            <div
              key={v}
              className="pointer-events-none absolute inset-x-0 h-px"
              style={{ bottom: `${(v / top) * 100}%`, background: v === 0 ? BASE : GRID }}
              aria-hidden="true"
            />
          ))}
          <div className="absolute inset-0 flex items-end" aria-hidden="true">
            {cols.map((c, i) => {
              const last = series.reduce((k, s, j) => (s.values[i] > 0 ? j : k), -1);
              return (
                <div
                  key={c.long}
                  className={`flex h-full flex-1 items-end justify-center ${active === i ? "bg-[var(--viz-hover)]" : ""}`}
                  onPointerEnter={() => setActive(i)}
                  onPointerDown={() => setActive(i)}
                >
                  {totals[i] > 0 && (
                    <div
                      className="flex w-[min(24px,72%)] flex-col-reverse gap-[2px]"
                      style={{ height: `max(2px, ${(totals[i] / top) * 100}%)` }}
                    >
                      {series.map((s, j) =>
                        s.values[i] > 0 ? (
                          <div
                            key={s.name}
                            className={j === last ? "rounded-t-[4px]" : ""}
                            style={{ flex: `${s.values[i]} 1 0`, minHeight: 1, background: s.color, filter: active === i ? "brightness(1.08)" : undefined }}
                          />
                        ) : null,
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {nothing && (
            <p className="absolute inset-0 grid place-items-center text-sm" style={{ color: INK2 }}>
              {empty}
            </p>
          )}
          {active != null && (
            <div
              className="pointer-events-none absolute top-0 z-10 flex min-w-[140px] max-w-[220px] flex-col gap-1 rounded-[10px] border border-[var(--viz-ring)] bg-surface px-3 py-2 shadow-[0_8px_24px_-8px_rgba(16,24,40,0.25)]"
              // Beside the column, never over it: right of it on the left half, left of it on the right half.
              style={{
                left: `${((active + 0.5) / n) * 100}%`,
                transform: active < n / 2 ? "translateX(18px)" : "translateX(calc(-100% - 18px))",
              }}
              role="status"
            >
              {series.length > 1 ? (
                <>
                  {series.map((s) => (
                    <span key={s.name} className="flex items-center gap-2 text-[13px]">
                      <span className="h-0.5 w-3 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                      <b className="font-semibold text-ink">{format(s.values[active] || 0)}</b>
                      <span style={{ color: INK2 }}>{s.name}</span>
                    </span>
                  ))}
                  <span className="text-[12px]" style={{ color: INK2 }}>
                    {cols[active].long} · {format(totals[active])} in all
                  </span>
                </>
              ) : (
                <>
                  <b className="text-[15px] font-semibold text-ink">{format(totals[active])}</b>
                  <span className="text-[12px]" style={{ color: INK2 }}>
                    {cols[active].long}
                    {detail ? ` · ${detail(active)}` : ""}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="relative ml-12 h-4 text-[11px]" style={{ color: INK2 }} aria-hidden="true">
        {labelled.map((i) => (
          <span
            key={i}
            className="absolute -translate-x-1/2 whitespace-nowrap"
            style={{ left: `clamp(16px, ${((i + 0.5) / n) * 100}%, calc(100% - 16px))` }}
          >
            {cols[i].short}
          </span>
        ))}
      </div>
      <details className="text-[13px]">
        <summary className="cursor-pointer select-none font-semibold text-sky-deep">Show the numbers</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-line">
          <table className="w-full border-collapse">
            <thead className="sticky top-0 bg-app text-left" style={{ color: INK2 }}>
              <tr>
                <th className="px-3 py-1.5 font-semibold">{unit === "month" ? "Month" : unit === "week" ? "Week" : "Day"}</th>
                {series.map((s) => (
                  <th key={s.name} className="px-3 py-1.5 text-right font-semibold">
                    {s.name}
                  </th>
                ))}
                {series.length > 1 && <th className="px-3 py-1.5 text-right font-semibold">Total</th>}
              </tr>
            </thead>
            <tbody>
              {cols.map((c, i) => (
                <tr key={c.long} className="border-t border-line-soft">
                  <td className="px-3 py-1.5">{c.long}</td>
                  {series.map((s) => (
                    <td key={s.name} className="px-3 py-1.5 text-right tabular-nums">
                      {format(s.values[i] || 0)}
                    </td>
                  ))}
                  {series.length > 1 && <td className="px-3 py-1.5 text-right tabular-nums">{format(totals[i])}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/**
 * Stat tile: label, value, and the change against the previous period
 * (arrow and sign as well as colour, so it never relies on colour alone).
 */
export function StatTile({ label, value, delta, note, dim }) {
  const tone = delta?.dir > 0 ? "text-[var(--viz-up)]" : delta?.dir < 0 ? "text-bad" : "text-ink-muted";
  return (
    <div className={`panel flex min-w-0 flex-col gap-1.5 transition-opacity ${dim ? "opacity-50" : ""}`}>
      <span className="text-sm font-medium text-ink-muted">{label}</span>
      <span className="truncate text-[30px] font-semibold leading-tight tracking-tight text-ink">{value}</span>
      {delta && (
        <span className={`flex items-center gap-1 text-[13px] font-medium ${tone}`}>
          <span aria-hidden="true">{delta.dir > 0 ? "▲" : delta.dir < 0 ? "▼" : "•"}</span>
          {delta.text}
        </span>
      )}
      {note && <span className="text-[13px] text-ink-muted">{note}</span>}
    </div>
  );
}

/** Ratios, one per row: name, share and "x of y", and a bar against its whole. */
export function MeterList({ rows }) {
  return (
    <ul className="flex flex-col gap-4">
      {rows.map(({ name, value, total, hint }) => {
        const pct = total > 0 ? Math.round((value / total) * 100) : null;
        return (
          <li key={name} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0">
                {name}
                {hint && <span className="block text-xs text-ink-muted">{hint}</span>}
              </span>
              <span className="shrink-0 text-right">
                <b className="font-semibold">{pct == null ? "—" : `${pct}%`}</b>{" "}
                <span className="text-xs text-ink-muted">
                  {value.toLocaleString("en-US")} of {total.toLocaleString("en-US")}
                </span>
              </span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full"
              style={{ background: TRACK }}
              role="meter"
              aria-label={name}
              aria-valuemin={0}
              aria-valuemax={total || 1}
              aria-valuenow={value}
              aria-valuetext={pct == null ? "No data" : `${pct}%, ${value} of ${total}`}
            >
              <div className="h-full rounded-full" style={{ width: `${pct ?? 0}%`, background: BLUE }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
