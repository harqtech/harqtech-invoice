import { useState } from "react";
import { AdminTitle, StatCard, Toggle } from "../ui.jsx";
import { useNotConnected } from "../hooks.jsx";
import { AD_PLACEMENTS, AD_RULES, AD_STATS, usd } from "../data.js";

export default function Ads() {
  const [slots, setSlots] = useState(() =>
    Object.fromEntries(AD_PLACEMENTS.map((p) => [p.id, p.on])),
  );
  const [rules, setRules] = useState(() =>
    Object.fromEntries(AD_RULES.map((r) => [r.id, r.on])),
  );
  const [notice, notConnected] = useNotConnected();

  return (
    <>
      <AdminTitle title="Ads" sample />
      {notice}

      <div className="grid grid-cols-3 gap-4">
        {AD_STATS.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>

      <section className="panel flex flex-col">
        <h2 className="pb-2 text-lg font-bold">Ad placements</h2>
        <table className="w-full table-fixed border-collapse text-left text-sm">
          <colgroup>
            <col />
            <col className="w-[130px]" />
            <col className="w-[120px]" />
            <col className="w-[130px]" />
            <col className="w-[70px]" />
          </colgroup>
          <thead>
            <tr className="cap border-b border-line-soft">
              <th className="py-2.5 font-semibold">Placement</th>
              <th className="py-2.5 pr-4 text-right font-semibold">Impressions</th>
              <th className="py-2.5 pr-4 text-right font-semibold">Revenue</th>
              <th className="py-2.5 font-semibold">Shown to</th>
              <th className="py-2.5 font-semibold">On</th>
            </tr>
          </thead>
          <tbody>
            {AD_PLACEMENTS.map((p, i) => (
              <tr key={p.id} className={i < AD_PLACEMENTS.length - 1 ? "border-b border-line-soft" : ""}>
                <td className="truncate py-3.5 font-semibold">{p.name}</td>
                <td className="py-3.5 pr-4 text-right tabular-nums">
                  {p.impressions.toLocaleString("en-US")}
                </td>
                <td className="py-3.5 pr-4 text-right tabular-nums">{usd(p.revenue)}</td>
                <td className="py-3.5">{p.audience}</td>
                <td className="py-3.5">
                  <Toggle
                    label={`Show ${p.name}`}
                    hideLabel
                    checked={slots[p.id]}
                    onChange={(v) => {
                      setSlots((s) => ({ ...s, [p.id]: v }));
                      notConnected("Saving ad placements");
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="panel flex flex-col">
        <h2 className="pb-1 text-lg font-bold">Rules</h2>
        {AD_RULES.map((r, i) => (
          <div
            key={r.id}
            className={`flex items-center justify-between gap-4 py-3.5 text-[15px] ${
              i < AD_RULES.length - 1 ? "border-b border-line-soft" : ""
            }`}
          >
            <span id={`rule-${r.id}`}>{r.label}</span>
            <Toggle
              label={r.label}
              hideLabel
              checked={rules[r.id]}
              onChange={(v) => {
                setRules((s) => ({ ...s, [r.id]: v }));
                notConnected("Saving ad rules");
              }}
            />
          </div>
        ))}
      </section>
    </>
  );
}
