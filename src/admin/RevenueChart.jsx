import { useState } from "react";
import { usd } from "./data.js";

// Two series, validated for colour-blind separation and 3:1 contrast on white
// (lighter steps of the brand navy and sky; the pure brand pair fails the checks).
const SERIES = [
  { key: "subscriptions", label: "Subscriptions", color: "#4A44A8" },
  { key: "other", label: "Paid downloads and ads", color: "#1E96C8" },
];
const HEIGHT = 240;

/** Stacked monthly revenue bars with a hover/focus tooltip and a table view. */
export default function RevenueChart({ data }) {
  const [active, setActive] = useState(null);
  const [table, setTable] = useState(false);
  const max = Math.max(...data.map((d) => d.subscriptions + d.other), 1);
  const top = Math.ceil(max / 5000) * 5000;
  const ticks = [0, top / 2, top];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-4 text-[13px] text-ink-muted" aria-hidden={table}>
          {SERIES.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-[3px]" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
        <button
          type="button"
          className="text-sm font-semibold text-sky-deep hover:underline"
          aria-pressed={table}
          onClick={() => setTable((t) => !t)}
        >
          {table ? "Show chart" : "Show table"}
        </button>
      </div>

      {table ? (
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="cap border-b border-[#EEF0F4] text-left">
              <th className="py-2 font-semibold">Month</th>
              {SERIES.map((s) => (
                <th key={s.key} className="py-2 text-right font-semibold">
                  {s.label}
                </th>
              ))}
              <th className="py-2 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.month} className="border-b border-[#EEF0F4]">
                <td className="py-2">{d.month}</td>
                <td className="py-2 text-right tabular-nums">{usd(d.subscriptions)}</td>
                <td className="py-2 text-right tabular-nums">{usd(d.other)}</td>
                <td className="py-2 text-right font-semibold tabular-nums">
                  {usd(d.subscriptions + d.other)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="flex gap-3">
          {/* y axis */}
          <div
            className="relative w-11 shrink-0 text-right text-xs text-ink-muted"
            style={{ height: HEIGHT }}
            aria-hidden="true"
          >
            {ticks.map((t) => (
              <span
                key={t}
                className="absolute right-0 -translate-y-1/2 tabular-nums"
                style={{ top: HEIGHT - (t / top) * HEIGHT }}
              >
                {t ? `$${t / 1000}k` : "$0"}
              </span>
            ))}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div
              className="relative flex items-end gap-3 border-b border-[#D0D5DD]"
              style={{ height: HEIGHT }}
              role="img"
              aria-label={`Stacked bar chart of monthly revenue for the last ${data.length} months, from ${usd(
                data[0].subscriptions + data[0].other,
              )} in ${data[0].month} to ${usd(
                data.at(-1).subscriptions + data.at(-1).other,
              )} in ${data.at(-1).month}. Use Show table for the numbers.`}
            >
              {/* recessive gridlines */}
              {ticks.slice(1).map((t) => (
                <div
                  key={t}
                  className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#EEF0F4]"
                  style={{ top: HEIGHT - (t / top) * HEIGHT }}
                  aria-hidden="true"
                />
              ))}
              {data.map((d, i) => {
                const total = d.subscriptions + d.other;
                const on = active === i;
                return (
                  <div
                    key={d.month}
                    className="relative flex h-full flex-1 cursor-default flex-col justify-end outline-none"
                    tabIndex={0}
                    aria-label={`${d.month}: ${usd(total)}`}
                    onMouseEnter={() => setActive(i)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                  >
                    <div
                      className="rounded-t-[4px]"
                      style={{
                        height: (d.other / top) * HEIGHT,
                        background: SERIES[1].color,
                        opacity: active === null || on ? 1 : 0.55,
                      }}
                    />
                    <div
                      className="mt-[2px]"
                      style={{
                        height: (d.subscriptions / top) * HEIGHT - 2,
                        background: SERIES[0].color,
                        opacity: active === null || on ? 1 : 0.55,
                      }}
                    />
                    {on && (
                      <div
                        className={`pointer-events-none absolute z-10 w-max rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-lg ${
                          i > data.length - 4 ? "right-0" : "left-0"
                        }`}
                        style={{ bottom: (total / top) * HEIGHT + 8 }}
                        role="status"
                      >
                        <div className="mb-1 font-semibold text-ink">{d.month}</div>
                        {SERIES.map((s) => (
                          <div key={s.key} className="flex items-center gap-2 text-ink-muted">
                            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
                            {s.label}
                            <span className="ml-auto pl-3 font-semibold tabular-nums text-ink">
                              {usd(d[s.key])}
                            </span>
                          </div>
                        ))}
                        <div className="mt-1 flex justify-between border-t border-line pt-1 font-semibold text-ink">
                          Total <span className="tabular-nums">{usd(total)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex gap-3 text-xs text-ink-muted" aria-hidden="true">
              {data.map((d) => (
                <span key={d.month} className="flex-1 text-center">
                  {d.month}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
