import { Link } from "react-router-dom";
import InfoPage from "../../components/InfoPage.jsx";
import { SITE } from "../../site.js";
import { usePageMeta } from "../../usePageMeta.js";

export default function Refunds() {
  usePageMeta(
    "Refund policy",
    `When ${SITE.name} refunds plan payments, and how to ask for a refund.`,
    "/refunds",
  );
  const mail = <a href={`mailto:${SITE.email}`}>{SITE.email}</a>;
  return (
    <InfoPage
      eyebrow="Legal"
      title="Refund policy"
      intro="When we refund plan payments, and how to ask for a refund."
      meta={`Last updated: ${SITE.policiesUpdated}`}
    >
      <div className="doc">
        <h2>How plans are paid</h2>
        <p>
          Business and Pro plans are paid in advance, in Nigerian naira, through Paystack. Each
          payment covers the period shown on the <Link to="/pricing">Pricing page</Link> (currently
          30 days). The Free plan costs nothing, so there is nothing to refund.
        </p>

        <h2>When we give a full refund</h2>
        <ul>
          <li>You were charged more than once for the same plan period.</li>
          <li>
            You were charged, but your plan was not activated and we could not fix it within three
            working days of you telling us.
          </li>
          <li>We charged you by mistake, or the wrong amount.</li>
        </ul>
        <p>Please ask within 14 days of the payment.</p>

        <h2>When we do not refund</h2>
        <ul>
          <li>The unused part of a plan period, once the plan has been activated.</li>
          <li>A change of mind after the plan has been activated.</li>
          <li>Accounts closed for breaking our <Link to="/terms">terms of service</Link>.</li>
        </ul>
        <p>
          If something else went wrong, write to us anyway. We look at every request and will be
          fair.
        </p>

        <h2>Paid but your plan did not change?</h2>
        <p>
          This usually means the payment confirmation was delayed. Sign out and back in, then check
          your plan in the app. If it still shows Free, email us with the details below and we will
          sort it out, usually without a refund being needed.
        </p>

        <h2>How to ask for a refund</h2>
        <p>Email {mail} with:</p>
        <ul>
          <li>The email address on your {SITE.name} account</li>
          <li>The Paystack payment reference (from your payment receipt or bank alert)</li>
          <li>The date and amount of the payment</li>
          <li>What went wrong</li>
        </ul>
        <p>We aim to reply within two working days.</p>

        <h2>How refunds are paid</h2>
        <p>
          Approved refunds go back to the card or account you paid with, through Paystack. It can
          take up to 10 working days for the money to show, depending on your bank.
        </p>

        <h2>Contact</h2>
        <p>
          Questions about a payment? Email {mail} or call <a href={SITE.phoneHref}>{SITE.phone}</a>.
        </p>
      </div>
    </InfoPage>
  );
}
