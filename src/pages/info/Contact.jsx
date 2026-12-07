import { useState } from "react";
import { Link } from "react-router-dom";
import InfoPage from "../../components/InfoPage.jsx";
import { SITE } from "../../site.js";
import { usePageMeta } from "../../usePageMeta.js";

const TOPICS = [
  "General question",
  "Billing or payment",
  "Problem with the app",
  "Account or data request",
  "Partnership or advertising",
];

function Card({ title, children }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-2xl border border-line bg-surface p-5">
      <span className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">{title}</span>
      {children}
    </div>
  );
}

export default function Contact() {
  usePageMeta(
    "Contact us",
    `Contact ${SITE.name}: email ${SITE.email} or call ${SITE.phone}. We aim to reply within two working days.`,
    "/contact",
  );
  const [form, setForm] = useState({ name: "", email: "", topic: TOPICS[0], message: "" });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // No server needed: open the visitor's email app with the message ready.
  const send = (e) => {
    e.preventDefault();
    const subject = `[${form.topic}] ${form.name || "Message"} via ${SITE.name}`;
    const body = `${form.message}\n\nName: ${form.name}\nReply to: ${form.email}`;
    window.location.href = `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <InfoPage
      eyebrow="Contact us"
      title="We're here to help"
      intro="Questions about invoices, your account or a payment? Get in touch and we'll get back to you."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Card title="Email">
          <a href={`mailto:${SITE.email}`} className="font-semibold text-sky-deep underline underline-offset-2 [overflow-wrap:anywhere]">
            {SITE.email}
          </a>
        </Card>
        <Card title="Phone">
          <a href={SITE.phoneHref} className="font-semibold text-sky-deep underline underline-offset-2">
            {SITE.phone}
          </a>
        </Card>
        <Card title="Location">
          <span className="font-semibold text-ink">{SITE.country}</span>
        </Card>
      </div>
      <p className="mt-4 text-sm text-ink-muted">
        We aim to reply within two working days.
      </p>

      <form
        onSubmit={send}
        className="mt-10 flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 sm:p-7"
      >
        <h2 className="font-display text-[22px] font-extrabold text-ink">Send us a message</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="lbl">
            Your name
            <input className="in" required value={form.name} onChange={set("name")} autoComplete="name" />
          </label>
          <label className="lbl">
            Your email
            <input className="in" type="email" required value={form.email} onChange={set("email")} autoComplete="email" />
          </label>
        </div>
        <label className="lbl">
          Topic
          <select className="in" value={form.topic} onChange={set("topic")}>
            {TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="lbl">
          Message
          <textarea className="in" rows={6} required value={form.message} onChange={set("message")} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn btn-p btn-lg">
            Write email
          </button>
          <span className="text-sm text-ink-muted">
            Opens your email app with the message ready to send.
          </span>
        </div>
      </form>

      <div className="doc mt-12">
        <h2>Before you write</h2>
        <ul>
          <li>
            <strong>Payment questions:</strong> include the email on your account and the Paystack
            payment reference from your receipt, so we can find the payment quickly.
          </li>
          <li>
            <strong>Problems with the app:</strong> tell us what you were doing, what you expected
            and what happened. A screenshot helps.
          </li>
          <li>
            <strong>Deleting your account or data:</strong> write from the email address on the
            account. See our <Link to="/privacy">privacy policy</Link> for your rights.
          </li>
          <li>
            <strong>How to write an invoice, add VAT or set payment terms:</strong> our{" "}
            <Link to="/guides">guides</Link> may answer it straight away.
          </li>
        </ul>
      </div>
    </InfoPage>
  );
}
