import { Link } from "react-router-dom";
import InfoPage from "../../components/InfoPage.jsx";
import { SITE } from "../../site.js";
import { usePageMeta } from "../../usePageMeta.js";

export default function Terms() {
  usePageMeta(
    "Terms of service",
    `The terms for using ${SITE.name}: accounts, acceptable use, plans and payments.`,
    "/terms",
  );
  const mail = <a href={`mailto:${SITE.email}`}>{SITE.email}</a>;
  return (
    <InfoPage
      eyebrow="Legal"
      title="Terms of service"
      intro={`The rules for using ${SITE.name}. Please read them before you use the service.`}
      meta={`Last updated: ${SITE.policiesUpdated}`}
    >
      <div className="doc">
        <h2>1. Agreement</h2>
        <p>
          These terms are an agreement between you and {SITE.company}, the business that runs{" "}
          {SITE.name}. By using the website or creating an account, you accept them. If you use{" "}
          {SITE.name} for a business, you accept them on behalf of that business.
        </p>

        <h2>2. The service</h2>
        <p>
          {SITE.name} lets you create, download, send and keep track of invoices and receipts. We
          may add, change or remove features to improve the service.
        </p>

        <h2>3. Your account</h2>
        <ul>
          <li>You must be at least 18, or old enough to make a binding contract where you live.</li>
          <li>Give accurate information and keep it up to date.</li>
          <li>Keep your password private. You are responsible for what happens in your account.</li>
          <li>Tell us straight away at {mail} if you think someone else has used your account.</li>
        </ul>

        <h2>4. Your content</h2>
        <p>
          The business details, customer details, invoices and receipts you add are yours. You let
          us store and process them only to provide the service to you.
        </p>
        <p>
          You are responsible for your documents: that they are accurate, that you have the right to
          use your customers&apos; details, and that you charge and pay the right taxes.{" "}
          {SITE.name} is a tool, not tax, legal or accounting advice.
        </p>

        <h2>5. Acceptable use</h2>
        <p>You must not use {SITE.name} to:</p>
        <ul>
          <li>Create false or misleading invoices or receipts, or commit fraud.</li>
          <li>Bill for anything illegal.</li>
          <li>Send spam or harass anyone.</li>
          <li>Break into, overload or disrupt the service, or try to get at other users&apos; data.</li>
          <li>Copy, resell or rebrand the service without our written permission.</li>
        </ul>

        <h2>6. Plans and payments</h2>
        <ul>
          <li>
            The Free plan costs nothing. It has monthly limits, shows ads, and adds a small{" "}
            {SITE.name} footer to documents.
          </li>
          <li>
            Paid plans (Business and Pro) cost what the <Link to="/pricing">Pricing page</Link> shows
            when you pay. Prices are in Nigerian naira and payments are processed by Paystack.
          </li>
          <li>
            A paid plan gives you its features for the period shown on the Pricing page (currently
            30 days), starting when the payment is confirmed. When the period ends, your account
            returns to the Free plan unless you renew.
          </li>
          <li>
            We may change prices. A change never affects a period you have already paid for.
          </li>
          <li>
            Refunds follow our <Link to="/refunds">refund policy</Link>.
          </li>
        </ul>

        <h2>7. Ads</h2>
        <p>
          Visitors without an account and Free plan users see ads. Do not click ads you do not mean
          to, and never ask others to click them.
        </p>

        <h2>8. Availability</h2>
        <p>
          We work to keep {SITE.name} running, but we cannot promise it will always be available or
          free of errors. We may need to pause it for maintenance or reasons outside our control.
          Keep your own copies (PDFs) of important documents.
        </p>

        <h2>9. Ending your use</h2>
        <p>
          You can stop using {SITE.name} at any time and ask us to delete your account. We may
          suspend or close an account that breaks these terms, puts other users at risk, or is used
          for fraud. Where we reasonably can, we will tell you first.
        </p>

        <h2>10. Disclaimer</h2>
        <p>
          {SITE.name} is provided &quot;as is&quot;. As far as the law allows, we give no promises
          beyond those written in these terms, for example that the service will suit a particular
          purpose.
        </p>

        <h2>11. Limit of liability</h2>
        <p>
          As far as the law allows, we are not liable for indirect losses such as lost profits, lost
          business or lost data, and our total liability to you is limited to the amount you paid us
          in the three months before the claim. Nothing in these terms limits liability that cannot
          be limited by law.
        </p>

        <h2>12. Governing law</h2>
        <p>
          These terms are governed by the laws of the Federal Republic of {SITE.country}. If a
          dispute cannot be settled by talking to us first, it will be decided by the courts of{" "}
          {SITE.country}.
        </p>

        <h2>13. Changes to these terms</h2>
        <p>
          We may update these terms. We will change the date at the top and, for important changes,
          tell account holders before they take effect. If you keep using {SITE.name} after that,
          you accept the new terms.
        </p>

        <h2>14. Contact</h2>
        <p>
          Questions about these terms? Email {mail}, call{" "}
          <a href={SITE.phoneHref}>{SITE.phone}</a>, or see our <Link to="/contact">contact page</Link>.
        </p>
      </div>
    </InfoPage>
  );
}
