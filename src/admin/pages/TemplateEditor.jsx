import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Loading, Notice } from "../../components/ui.jsx";
import { AdminProblem, AdminTitle, Toggle } from "../ui.jsx";
import { adminCall, useAction, useAdmin, useRole } from "../hooks.jsx";
import { DOC_TYPES, human, listOf, pick, planCode } from "../data.js";

const A4W = 794; // A4 at 96 dpi
const A4H = 1123;
const THUMB_TYPES = ["image/png", "image/jpeg", "image/webp"];

const asJson = (v) => (v == null || v === "" ? "{}" : typeof v === "string" ? v : JSON.stringify(v, null, 2));
const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const toForm = (t) => ({
  name: t?.name ?? "",
  slug: t?.slug ?? "",
  doc_type: t?.doc_type || "invoice",
  min_plan: t ? planCode(pick(t, "min_plan", "required_plan", "plan")) : "free",
  is_active: t ? t.is_active !== false : true,
  html: t?.html ?? "",
  css: t?.css ?? "",
  default_config: asJson(t?.default_config),
  config_schema: asJson(t?.config_schema),
});

function parseJson(text, label) {
  try {
    return text.trim() ? JSON.parse(text) : {};
  } catch (e) {
    throw new Error(`${label} is not valid JSON (${e.message}).`, { cause: e });
  }
}

/** API body: every field for a new template, only the changed ones otherwise. */
function bodyFor(form, tpl) {
  const before = toForm(tpl);
  const out = {};
  for (const k of Object.keys(form)) {
    if (tpl && form[k] === before[k]) continue;
    if (k === "default_config") out[k] = parseJson(form[k], "Default settings");
    else if (k === "config_schema") out[k] = parseJson(form[k], "Settings schema");
    else out[k] = typeof form[k] === "string" && k !== "html" && k !== "css" ? form[k].trim() : form[k];
  }
  return out;
}

/** Answer of POST templates/preview/: plain HTML, or JSON holding it. */
function previewHtml(text) {
  try {
    const j = JSON.parse(text);
    if (typeof j === "string") return j;
    return pick(j, "html", "rendered", "content") ?? text;
  } catch {
    return text;
  }
}

/**
 * Template HTML is shown only in a sandboxed frame: no scripts, no access to
 * this page. It is drawn at A4 width and scaled down to fit the column.
 */
function SandboxPreview({ html }) {
  const box = useRef(null);
  const [w, setW] = useState(A4W);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scale = Math.min(1, w / A4W);
  return (
    <div ref={box} className="overflow-hidden rounded-xl border border-line bg-white" style={{ height: A4H * scale + 2 }}>
      <iframe
        title="Template preview"
        sandbox=""
        srcDoc={html}
        style={{ width: A4W, height: A4H, border: 0, transform: `scale(${scale})`, transformOrigin: "top left" }}
      />
    </div>
  );
}

function Editor({ tpl, planCodes, onSaved }) {
  const { superuser } = useRole();
  const navigate = useNavigate();
  const ro = !superuser;
  const [form, setForm] = useState(() => toForm(tpl));
  const [slugTouched, setSlugTouched] = useState(Boolean(tpl));
  const [previewAs, setPreviewAs] = useState(tpl?.doc_type === "receipt" ? "receipt" : "invoice");
  const [pv, setPv] = useState({ html: "", error: null, busy: Boolean(tpl?.id) });
  const act = useAction();
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const docType = form.doc_type === "both" ? previewAs : form.doc_type;

  // Saved templates: show the stored design straight away.
  const storedId = tpl?.id;
  const storedType = tpl?.doc_type === "receipt" ? "receipt" : "invoice";
  useEffect(() => {
    if (storedId == null) return;
    let live = true;
    adminCall("/templates/preview/", {
      method: "POST",
      body: { template_id: storedId, doc_type: storedType },
      as: "text",
    })
      .then((t) => live && setPv({ html: previewHtml(t), error: null, busy: false }))
      .catch((e) => live && setPv({ html: "", error: e, busy: false }));
    return () => {
      live = false;
    };
  }, [storedId, storedType]);

  // The form as it is now, saved or not.
  const updatePreview = async () => {
    setPv((p) => ({ ...p, error: null, busy: true }));
    try {
      const body = {
        ...(tpl?.id != null ? { template_id: tpl.id } : {}),
        html: form.html,
        css: form.css,
        default_config: parseJson(form.default_config, "Default settings"),
        config_schema: parseJson(form.config_schema, "Settings schema"),
        doc_type: docType,
      };
      const t = await adminCall("/templates/preview/", { method: "POST", body, as: "text" });
      setPv({ html: previewHtml(t), error: null, busy: false });
    } catch (e) {
      setPv((p) => ({ ...p, error: e, busy: false }));
    }
  };

  const save = () =>
    act.run("save", async () => {
      const body = bodyFor(form, tpl);
      if (!tpl) {
        if (!body.name || !body.slug || !body.html) throw new Error("A new template needs a name, a slug and its HTML.");
        const created = await adminCall("/templates/", { method: "POST", body });
        if (created?.id != null) navigate(`/admin/templates/${created.id}`, { replace: true });
        return "Template created.";
      }
      if (!Object.keys(body).length) return "Nothing changed.";
      await adminCall(`/templates/${tpl.id}/`, { method: "PATCH", body });
      onSaved();
      return "Saved.";
    });

  const uploadThumb = (file) => {
    if (!file) return;
    act.run("thumb", async () => {
      if (!THUMB_TYPES.includes(file.type)) throw new Error("The thumbnail must be a PNG, JPEG or WebP image.");
      if (file.size > 1024 * 1024) throw new Error("The thumbnail must be 1 MB or smaller.");
      const fd = new FormData();
      fd.append("thumbnail", file);
      await adminCall(`/templates/${tpl.id}/thumbnail/`, { method: "POST", form: fd });
      onSaved();
      return "Thumbnail uploaded.";
    });
  };

  const thumb = pick(tpl, "thumbnail_url", "thumbnail");
  const code = (k, label, h, hint) => (
    <label className="lbl">
      <span>
        {label}
        {hint && <span className="ml-1.5 font-normal text-ink-muted">{hint}</span>}
      </span>
      <textarea
        className={`in ${h} py-2.5 font-mono !text-[12.5px] leading-relaxed`}
        spellCheck={false}
        value={form[k]}
        readOnly={ro}
        onChange={(e) => set(k)(e.target.value)}
      />
    </label>
  );

  return (
    <>
      <AdminTitle
        title={tpl ? tpl.name || "Template" : "New template"}
        subtitle={ro ? "View only: a superuser can change templates." : undefined}
      >
        <Link to="/admin/templates" className="btn">
          All templates
        </Link>
        {superuser && (
          <button type="button" className="btn btn-p" disabled={Boolean(act.busy)} onClick={save}>
            {act.busy === "save" ? "Saving…" : tpl ? "Save changes" : "Create template"}
          </button>
        )}
      </AdminTitle>
      <Notice>{act.ok}</Notice>
      {act.error && !act.error.status ? (
        <p className="rounded-xl bg-[#FDE6E6] px-4 py-3 text-sm text-[#A4201A]" role="alert">
          {act.error.message}
        </p>
      ) : (
        <AdminProblem error={act.error} />
      )}

      <div className="grid grid-cols-2 items-start gap-5">
        <section className="panel flex min-w-0 flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="lbl">
              Name
              <input
                className="in !h-11"
                value={form.name}
                readOnly={ro}
                onChange={(e) => {
                  const v = e.target.value;
                  setForm((f) => ({ ...f, name: v, slug: slugTouched ? f.slug : slugify(v) }));
                }}
              />
            </label>
            <label className="lbl">
              Slug
              <input
                className="in !h-11 font-mono !text-sm"
                value={form.slug}
                readOnly={ro}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug")(e.target.value);
                }}
              />
            </label>
            <label className="lbl">
              Used for
              <select className="in !h-11" value={form.doc_type} disabled={ro} onChange={(e) => set("doc_type")(e.target.value)}>
                {DOC_TYPES.map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="lbl">
              Lowest plan that can use it
              <select className="in !h-11" value={form.min_plan} disabled={ro} onChange={(e) => set("min_plan")(e.target.value)}>
                {planCodes.map((c) => (
                  <option key={c} value={c}>
                    {human(c)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl bg-app px-4 py-3 text-sm">
            <span>
              <b className="font-semibold">{form.is_active ? "Live" : "Off"}</b>
              <span className="text-ink-muted">
                {form.is_active ? ": customers can pick it." : ": hidden from customers (templates are switched off, not deleted)."}
              </span>
            </span>
            <Toggle label="Live" hideLabel checked={form.is_active} disabled={ro} onChange={set("is_active")} />
          </div>

          {tpl && (
            <div className="flex items-center gap-4">
              <div className="h-[84px] w-[64px] shrink-0 overflow-hidden rounded-lg border border-line bg-app">
                {typeof thumb === "string" && <img src={thumb} alt="Current thumbnail" className="h-full w-full object-cover object-top" />}
              </div>
              <div className="flex flex-col gap-1.5 text-sm">
                <b className="font-semibold">Thumbnail</b>
                <span className="text-xs text-ink-muted">PNG, JPEG or WebP, up to 1 MB.</span>
                {superuser && (
                  <label className="btn h-9 w-fit cursor-pointer text-sm">
                    {act.busy === "thumb" ? "Uploading…" : thumb ? "Replace" : "Upload"}
                    <input
                      type="file"
                      accept={THUMB_TYPES.join(",")}
                      className="sr-only"
                      onChange={(e) => {
                        uploadThumb(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {code("html", "HTML", "min-h-[320px]")}
          {code("css", "CSS", "min-h-[180px]")}
          {code("default_config", "Default settings", "min-h-[140px]", "(JSON)")}
          {code("config_schema", "Settings schema", "min-h-[140px]", "(JSON)")}
        </section>

        <section className="panel sticky top-6 flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Preview</h2>
            <div className="flex items-center gap-2">
              {form.doc_type === "both" && (
                <select className="in !h-10 !w-auto pr-9 text-sm" aria-label="Preview as" value={previewAs} onChange={(e) => setPreviewAs(e.target.value)}>
                  <option value="invoice">As invoice</option>
                  <option value="receipt">As receipt</option>
                </select>
              )}
              <button type="button" className="btn h-10 text-sm" disabled={pv.busy} onClick={updatePreview}>
                {pv.busy ? "Rendering…" : "Update preview"}
              </button>
            </div>
          </div>
          <p className="text-xs text-ink-muted">
            Sample data, rendered by the server from the form as it is now (saved or not).
            Shown in a locked frame: scripts in a template do not run here.
          </p>
          {pv.error && (
            <p className="rounded-xl bg-[#FDE6E6] px-4 py-3 text-sm text-[#A4201A]" role="alert">
              {pv.error.message || "The preview could not be made."}
            </p>
          )}
          {pv.html ? (
            <div className={pv.busy ? "opacity-60" : ""}>
              <SandboxPreview html={pv.html} />
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-line py-16 text-center text-sm text-ink-muted">
              {pv.busy ? "Rendering…" : "Press Update preview to see this template."}
            </p>
          )}
        </section>
      </div>
    </>
  );
}

export default function TemplateEditor() {
  const { id } = useParams();
  const isNew = id === "new";
  const [tick, setTick] = useState(0);
  const { data, error, loading, missing } = useAdmin(isNew ? null : `/templates/${id}/`, undefined, tick);
  const plans = useAdmin("/plans/");
  const codes = listOf(plans.data).map((p) => String(p.code).toLowerCase());
  const planCodes = codes.length ? codes : ["free", "business", "pro"];
  // Only use an answer for this template (not one left from another page).
  const tpl = !isNew && data && String(data.id) === String(id) ? data : null;

  if (!isNew && !tpl)
    return (
      <>
        <AdminTitle title="Template">
          <Link to="/admin/templates" className="btn">
            All templates
          </Link>
        </AdminTitle>
        {loading || (!error && !missing) ? (
          <Loading label="Loading template…" />
        ) : missing ? (
          <p className="panel py-10 text-center text-sm text-ink-muted">
            This template was not found, or the admin API is not live on the server yet.
          </p>
        ) : (
          <AdminProblem error={error} />
        )}
      </>
    );

  return (
    <Editor
      key={isNew ? "new" : id}
      tpl={isNew ? null : tpl}
      planCodes={planCodes}
      onSaved={() => setTick((t) => t + 1)}
    />
  );
}
