import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loading } from "../../components/ui.jsx";
import {
  AdminProblem,
  AdminTitle,
  DataTable,
  FilterInput,
  FilterSelect,
  KeyValues,
  ListFooter,
  Toggle,
  YesNo,
} from "../ui.jsx";
import { useAdminList, useDebounced } from "../hooks.jsx";
import { fmtDateTime, human, pick } from "../data.js";

const received = (e) => pick(e, "received_at", "created_at", "timestamp");
const eventType = (e) => pick(e, "event_type", "event", "type") || "—";
const errorText = (e) => {
  const v = pick(e, "error", "error_message", "last_error");
  return v && typeof v === "object" ? JSON.stringify(v) : v;
};

export default function Webhooks() {
  const [params] = useSearchParams();
  const [f, setF] = useState({
    processed: params.get("processed") || "",
    has_error: params.get("has_error") === "true",
    provider: params.get("provider") || "",
  });
  const [type, setType] = useState("");
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const eventTerm = useDebounced(type.trim());
  const [selected, setSelected] = useState(null);

  const list = useAdminList("/webhook-events/", {
    processed: f.processed,
    has_error: f.has_error ? "true" : undefined,
    provider: f.provider,
    event_type: eventTerm,
  });
  const rows = list.rows;
  const sel = rows.find((e) => String(e.id) === String(selected));

  return (
    <>
      <AdminTitle
        title="Webhook events"
        subtitle="Messages from Paystack about payments. An event with an error may mean a plan was not switched on."
      />
      <AdminProblem missing={list.missing} error={list.error} />

      <div className="flex flex-wrap items-start gap-5">
        <section className="panel flex min-w-0 flex-[2_1_600px] flex-col gap-3.5">
          <div className="flex flex-wrap items-end gap-3">
            <FilterSelect
              label="Processed"
              value={f.processed}
              onChange={set("processed")}
              options={[["", "Any"], ["true", "Processed"], ["false", "Not processed"]]}
            />
            <FilterSelect label="Provider" value={f.provider} onChange={set("provider")} options={[["", "Any"], ["paystack", "Paystack"]]} />
            <FilterInput label="Event type" value={type} onChange={setType} placeholder="e.g. charge.success" width="w-[200px]" />
            <span className="pb-2 text-sm">
              <Toggle label="Only events with an error" checked={f.has_error} onChange={set("has_error")} />
            </span>
          </div>

          {list.loading && !list.data ? (
            <Loading label="Loading events…" />
          ) : (
            <DataTable
              dim={list.loading}
              rows={rows}
              selected={sel?.id}
              onRow={(e) => setSelected(e.id)}
              empty={list.missing ? "Waiting for the admin API." : "No events match."}
              cols={[
                { key: "when", label: "Received", width: "w-[160px]", render: (e) => <span className="text-ink-muted">{fmtDateTime(received(e))}</span> },
                {
                  key: "event",
                  label: "Event",
                  render: (e) => (
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-mono text-[13px] font-semibold">{eventType(e)}</span>
                      {errorText(e) && <span className="truncate text-xs text-[#A4201A]">{errorText(e)}</span>}
                    </span>
                  ),
                },
                { key: "provider", label: "Provider", width: "w-[110px]", render: (e) => human(e.provider) || "—" },
                { key: "processed", label: "Processed", width: "w-[110px]", render: (e) => <YesNo value={e.processed} /> },
              ]}
            />
          )}
          <ListFooter data={list.data} page={list.page} setPage={list.setPage} rows={rows} noun="events" />
        </section>

        {sel && (
          <aside className="panel flex min-w-0 flex-[1_1_340px] flex-col gap-4" aria-label="Event details">
            <div className="flex flex-col gap-1">
              <h2 className="font-mono text-lg font-bold [overflow-wrap:anywhere]">{eventType(sel)}</h2>
              <span className="text-sm text-ink-muted">{fmtDateTime(received(sel))}</span>
            </div>
            <KeyValues obj={sel} skip={["id"]} />
          </aside>
        )}
      </div>
    </>
  );
}
