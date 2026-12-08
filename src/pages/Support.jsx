import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { request } from "../api.js";
import { mailtoLink, whatsappLink } from "../docOut.js";
import FieldError from "../components/FieldError.jsx";
import InfoPage from "../components/InfoPage.jsx";
import { PageHeader } from "../components/ui.jsx";
import { IconCheck, IconHelp, IconMail, IconStar, IconWhatsApp } from "../components/icons.jsx";
import { SITE } from "../site.js";
import { usePageMeta } from "../usePageMeta.js";

// What the message is about. Values are what POST /support/ stores.
const KINDS = [
  ["feedback", "Feedback"],
  ["problem", "Problem"],
  ["idea", "Idea"],
  ["question", "Question"],
];
const PROMPTS = {
  feedback: "What do you like, and what should we make better?",
  problem: "What were you doing, what did you expect, and what happened?",
  idea: "What would you like Harqtech Invoice to do?",
  question: "What would you like to know?",
};
const RATING_WORDS = ["", "Poor", "Not great", "Okay", "Good", "Excellent"];

const FAQ = [
  [
    "How do I send a receipt on WhatsApp?",
    "Open the receipt or invoice and tap Share. Pick PDF or Picture, then tap Share to apps (on phones) or WhatsApp. The message to your customer is written for you.",
  ],
  [
    "Can I post a receipt on Instagram or Facebook?",
    "Yes. In Share, pick Picture. Instagram and Facebook take pictures, not PDFs.",
  ],
  [
    "I paid but my plan did not change.",
    "Refresh the page after a minute. If it still shows your old plan, send us the Paystack reference from your payment email and we will fix it.",
  ],
  [
    "How do I remove the Harqtech footer from my documents?",
    "Upgrade to a paid plan on the Pricing page. New PDFs then come without the footer.",
  ],
];

/** 1 to 5 stars, as native radio buttons (arrow keys work). */
function Stars({ value, onChange }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold text-ink-mid">
        How would you rate {SITE.name}?
      </legend>
      <div className="flex flex-wrap items-center gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            className="cursor-pointer rounded-lg p-1 transition-transform hover:scale-110 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sky-brand motion-reduce:transition-none"
            onMouseEnter={() => setHover(n)}
          >
            <input
              type="radio"
              name="rating"
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className="sr-only"
            />
            <IconStar
              size={34}
              filled={n <= shown}
              className={n <= shown ? "text-[#F5B301]" : "text-ink-faint"}
            />
            <span className="sr-only">
              {n} {n === 1 ? "star" : "stars"}, {RATING_WORDS[n]}
            </span>
          </label>
        ))}
        <span className="ml-2 text-sm font-semibold text-ink-mid" aria-hidden="true">
          {RATING_WORDS[shown] || "Tap a star"}
        </span>
      </div>
    </fieldset>
  );
}

function HelpCard({ href, to, icon, title, text }) {
  const body = (
    <>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-soft text-sky-deep">
        {icon}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold text-ink">{title}</span>
        <span className="text-sm text-ink-muted [overflow-wrap:anywhere]">{text}</span>
      </span>
    </>
  );
  const cls =
    "flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-sky-brand hover:bg-sky-soft/40 sm:flex-col sm:items-start sm:gap-3";
  return to ? (
    <Link to={to} className={cls}>
      {body}
    </Link>
  ) : (
    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className={cls}>
      {body}
    </a>
  );
}

/** The plain-text version of a message, for WhatsApp or email when our server cannot take it. */
function asText(form) {
  const kind = KINDS.find(([k]) => k === form.kind)?.[1] || "Feedback";
  const stars = form.rating ? ` · ${"★".repeat(form.rating)}${"☆".repeat(5 - form.rating)} (${form.rating}/5)` : "";
  const from = [form.name.trim(), form.email.trim()].filter(Boolean).join(", ");
  return `${kind}${stars}\n\n${form.message.trim()}${from ? `\n\nFrom: ${from}` : ""}`;
}

/** Field names the form shows errors for; any other error is about the server. */
const FIELDS = ["kind", "rating", "message", "name", "email"];

function SupportBody({ inApp }) {
  const { user } = useAuth();
  const blank = () => ({
    kind: "feedback",
    rating: 0,
    message: "",
    name: user?.full_name || "",
    email: user?.email || "",
  });
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [done, setDone] = useState(false);
  // Our server could not take the message: offer WhatsApp and email with it typed.
  const [fallback, setFallback] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setErr(null);
    setFallback(false);
    setBusy(true);
    try {
      await request("/support/", {
        method: "POST",
        timeout: 20000,
        body: {
          kind: form.kind,
          rating: form.rating || null,
          message: form.message.trim(),
          name: form.name.trim(),
          email: form.email.trim(),
          page: inApp ? "app" : "website",
        },
      });
      setDone(true);
    } catch (e2) {
      const fieldError =
        e2?.details && typeof e2.details === "object" && FIELDS.some((k) => e2.details[k]);
      if (fieldError || e2?.status === 429) setErr(e2);
      else setFallback(true);
    } finally {
      setBusy(false);
    }
  };

  const text = asText(form);
  const subject = `${KINDS.find(([k]) => k === form.kind)?.[1] || "Feedback"} for ${SITE.name}`;

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="quick-help" className="flex flex-col gap-3">
        <h2 id="quick-help" className="font-display text-xl font-extrabold text-ink">
          Need help fast?
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <HelpCard
            href={whatsappLink(SITE.whatsapp, `Hello ${SITE.company}, I need help with ${SITE.name}.`)}
            icon={<IconWhatsApp size={22} className="text-[#25D366]" />}
            title="Chat on WhatsApp"
            text={SITE.phone}
          />
          <HelpCard href={`mailto:${SITE.email}`} icon={<IconMail size={22} />} title="Email us" text={SITE.email} />
          <HelpCard to="/guides" icon={<IconHelp size={22} />} title="Read the guides" text="Invoices, VAT, payment terms" />
        </div>
      </section>

      {done ? (
        <section className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-surface p-6 sm:p-8" role="status">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-ok-bg text-ok">
            <IconCheck size={26} />
          </span>
          <h2 className="font-display text-[22px] font-extrabold text-ink">Thank you!</h2>
          <p className="text-ink-mid">
            Your message reached us. We read every one
            {form.email.trim() ? `, and if you asked something we will reply to ${form.email.trim()} within two working days` : ""}
            .
          </p>
          <button
            type="button"
            className="btn mt-1"
            onClick={() => {
              setForm(blank());
              setDone(false);
            }}
          >
            Send another message
          </button>
        </section>
      ) : (
        <form
          onSubmit={submit}
          className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5 sm:p-7"
          aria-labelledby="feedback-title"
        >
          <div className="flex flex-col gap-1">
            <h2 id="feedback-title" className="font-display text-[22px] font-extrabold text-ink">
              Send us your feedback
            </h2>
            <p className="text-sm text-ink-muted">
              Tell us what you think, report a problem or share an idea. We read every message.
            </p>
          </div>

          <Stars value={form.rating} onChange={(n) => setForm((f) => ({ ...f, rating: n }))} />
          <FieldError error={err} name="rating" />

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold text-ink-mid">What is it about?</legend>
            <div className="flex flex-wrap gap-2">
              {KINDS.map(([k, label]) => (
                <label
                  key={k}
                  className={`inline-flex h-10 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sky-brand ${
                    form.kind === k ? "pill-on" : "border-line-strong bg-surface text-ink-mid hover:bg-app"
                  }`}
                >
                  <input
                    type="radio"
                    name="kind"
                    value={k}
                    checked={form.kind === k}
                    onChange={set("kind")}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </div>
            <FieldError error={err} name="kind" />
          </fieldset>

          <label className="lbl">
            Your message
            <textarea
              className="in font-normal"
              rows={6}
              required
              minLength={3}
              maxLength={3000}
              placeholder={PROMPTS[form.kind]}
              value={form.message}
              onChange={set("message")}
            />
            <FieldError error={err} name="message" />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="lbl">
              Your name (optional)
              <input className="in" value={form.name} onChange={set("name")} autoComplete="name" maxLength={120} />
              <FieldError error={err} name="name" />
            </label>
            <label className="lbl">
              Your email {user ? "" : "(so we can reply)"}
              <input
                className="in"
                type="email"
                value={form.email}
                onChange={set("email")}
                autoComplete="email"
                maxLength={254}
                required={!user}
              />
              <FieldError error={err} name="email" />
            </label>
          </div>

          {err && !FIELDS.some((k) => err.details?.[k]) && (
            <p className="rounded-xl bg-bad-bg px-4 py-3 text-sm text-bad" role="alert">
              {err.status === 429
                ? "You have sent a few messages already. Please wait a little and try again."
                : err.message || "Something went wrong. Please try again."}
            </p>
          )}

          {fallback && (
            <div className="flex flex-col gap-3 rounded-xl border border-warn-line bg-warn-soft p-4" role="alert">
              <p className="text-sm text-warn">
                We could not save your message right now. Please send it to us directly, it is
                already typed for you:
              </p>
              <div className="flex flex-wrap gap-2.5">
                <a className="btn" href={whatsappLink(SITE.whatsapp, text)} target="_blank" rel="noreferrer">
                  <IconWhatsApp className="text-[#25D366]" />
                  Send on WhatsApp
                </a>
                <a className="btn" href={mailtoLink(SITE.email, subject, text)}>
                  <IconMail />
                  Send by email
                </a>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn btn-p btn-lg" disabled={busy || !form.message.trim()}>
              {busy ? "Sending…" : "Send feedback"}
            </button>
            {!form.rating && (
              <span className="text-sm text-ink-muted">A star rating helps us a lot, but it is optional.</span>
            )}
          </div>
        </form>
      )}

      <section aria-labelledby="faq" className="flex flex-col gap-3">
        <h2 id="faq" className="font-display text-xl font-extrabold text-ink">
          Common questions
        </h2>
        <div className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {q}
                <span
                  className="text-xl leading-none text-ink-muted transition-transform group-open:rotate-45 motion-reduce:transition-none"
                  aria-hidden="true"
                >
                  +
                </span>
              </summary>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-mid">{a}</p>
            </details>
          ))}
        </div>
        <p className="text-sm text-ink-muted">
          Other questions? See the{" "}
          <Link to="/guides" className="font-semibold text-sky-deep hover:underline">
            guides
          </Link>{" "}
          or{" "}
          <Link to="/contact" className="font-semibold text-sky-deep hover:underline">
            contact us
          </Link>
          .
        </p>
      </section>
    </div>
  );
}

export default function Support({ inApp = false }) {
  usePageMeta(
    "Help and feedback",
    `Get help with ${SITE.name} on WhatsApp or email, read answers to common questions, and tell us what you think.`,
    "/support",
  );
  if (inApp)
    return (
      <>
        <PageHeader title="Help & feedback" subtitle="Get help, rate the app and tell us what to improve." />
        <div className="w-full max-w-[860px]">
          <SupportBody inApp />
        </div>
      </>
    );
  return (
    <InfoPage
      eyebrow="Help & feedback"
      title="We'd love to hear from you"
      intro="Rate the app, report a problem or share an idea. Every message is read by our team."
    >
      <SupportBody />
    </InfoPage>
  );
}
