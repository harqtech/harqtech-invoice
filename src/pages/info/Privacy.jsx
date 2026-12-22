import { Link } from "react-router-dom";
import InfoPage from "../../components/InfoPage.jsx";
import { SITE } from "../../site.js";
import { usePageMeta } from "../../usePageMeta.js";

export default function Privacy() {
  usePageMeta(
    "Privacy policy",
    `How ${SITE.name} collects, uses and protects your information, including cookies and Google advertising.`,
    "/privacy",
  );
  const mail = <a href={`mailto:${SITE.email}`}>{SITE.email}</a>;
  return (
    <InfoPage
      eyebrow="Legal"
      title="Privacy policy"
      intro={`How ${SITE.name} collects, uses and protects your information.`}
      meta={`Last updated: ${SITE.policiesUpdated}`}
    >
      <div className="doc">
        <h2>Who we are</h2>
        <p>
          {SITE.name} ({SITE.url.replace("https://", "")}) is run by {SITE.company}, based in{" "}
          {SITE.country}. In this policy, &quot;we&quot; and &quot;us&quot; mean {SITE.company}. If you
          have any question about your information, email us at {mail}.
        </p>

        <h2>Information we collect</h2>
        <h3>When you create an account</h3>
        <p>
          Your name, email address and password. Passwords are stored in encrypted (hashed) form, so
          we cannot read them.
        </p>
        <h3>When you use the app</h3>
        <ul>
          <li>
            Your business details: name, email, phone, address, logo, currency and numbering settings,
            and your signature if you add one. Your signature is only used to print on your own
            invoices and receipts, and you can remove it at any time in Settings.
          </li>
          <li>Your customers&apos; details that you add, such as name, email, phone and address.</li>
          <li>The invoices and receipts you create, including items, amounts, notes and payment status.</li>
        </ul>
        <p>
          You are responsible for having the right to share your customers&apos; details with us. We
          use them only to make and keep your documents.
        </p>
        <h3>When you use the free invoice page</h3>
        <p>
          Your draft is saved in your own browser (local storage) so it is still there when you come
          back. Downloading the PDF needs a free account. When you download it, the invoice details
          are sent to our server to make the PDF; we do not save them. If our server is unavailable, the PDF is made in your browser and
          nothing is sent to us.
        </p>
        <h3>When you pay for a plan</h3>
        <p>
          Payments are handled by Paystack. You enter your card or bank details on Paystack&apos;s
          page, not ours, and we never see or store your full card number. Paystack tells us the
          payment reference, the amount, the currency, the date and whether the payment succeeded.
        </p>
        <h3>Technical information</h3>
        <p>
          Like most websites, our hosting providers record technical data such as your IP address,
          browser type, device and the pages you visit, to keep the service running and secure.
          Our host also tells the website which country you are in, worked out from your IP
          address, so we can show plan prices in naira in Nigeria and in US dollars elsewhere. We
          do not store it on our servers.
        </p>

        <h2>How we use your information</h2>
        <ul>
          <li>To provide the service: create, store and show your invoices, receipts and customers.</li>
          <li>To run your account: sign you in, verify your email and reset your password.</li>
          <li>To process plan payments and keep billing records.</li>
          <li>To answer your messages and give support.</li>
          <li>To keep the service secure and prevent fraud and abuse.</li>
          <li>To show ads to visitors and Free plan users, as explained below.</li>
          <li>To meet legal and tax obligations.</li>
        </ul>
        <p>We do not sell your personal information.</p>

        <h2>Cookies, local storage and advertising</h2>
        <p>
          We use your browser&apos;s local storage to keep you signed in, remember which business you
          are working on, remember your country for showing prices, and save drafts. You can clear it at any time in your browser settings;
          you will then be signed out.
        </p>
        <h3>Google AdSense</h3>
        <p>
          We show ads from Google AdSense to visitors without an account and to Free plan users.
          Business and Pro plans have no ads.
        </p>
        <ul>
          <li>
            Third-party vendors, including Google, use cookies to serve ads based on a user&apos;s
            prior visits to this website or other websites.
          </li>
          <li>
            Google&apos;s use of advertising cookies enables it and its partners to serve ads to our
            users based on their visit to our site and/or other sites on the Internet.
          </li>
          <li>
            You may opt out of personalised advertising by visiting{" "}
            <a href="https://adssettings.google.com" target="_blank" rel="noreferrer">
              Google Ads Settings
            </a>
            . You can also opt out of some third-party vendors&apos; use of cookies for personalised
            advertising at{" "}
            <a href="https://www.aboutads.info/choices" target="_blank" rel="noreferrer">
              www.aboutads.info
            </a>
            .
          </li>
        </ul>
        <p>
          To learn more, see{" "}
          <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noreferrer">
            how Google uses information from sites that use its services
          </a>
          .
        </p>

        <h2>Who we share information with</h2>
        <p>We share information only with the service providers we need to run {SITE.name}:</p>
        <ul>
          <li>Hosting providers that run our website, servers and database (currently Vercel and Render).</li>
          <li>Paystack, to process plan payments.</li>
          <li>Google, for advertising (AdSense) and the fonts used on our pages.</li>
          <li>An email delivery provider, to send account emails such as verification and password resets, and invoices you choose to send by email.</li>
        </ul>
        <p>
          We may also share information if the law requires it, to protect our rights or users&apos;
          safety, or as part of a sale or merger of our business, in which case this policy will
          still apply to your information.
        </p>

        <h2>Where your information is stored</h2>
        <p>
          Our service providers may store and process information outside {SITE.country}. We use
          providers that protect it with appropriate safeguards.
        </p>

        <h2>How long we keep it</h2>
        <p>
          We keep your account information and documents while your account is open. If you ask us
          to delete your account, we delete your information within 30 days, except records we must
          keep by law, such as payment and tax records.
        </p>

        <h2>How we protect it</h2>
        <p>
          We use encrypted connections (HTTPS), hashed passwords and access controls. No system is
          perfectly secure, so please use a strong password and keep it private.
        </p>

        <h2>Your rights</h2>
        <p>
          Under the Nigeria Data Protection Act 2023 and other laws that may apply to you, you can
          ask to see the information we hold about you, correct it, delete it, receive a copy of it,
          or object to how we use it. Email {mail} from the address on your account. You can also
          complain to the Nigeria Data Protection Commission.
        </p>

        <h2>Children</h2>
        <p>
          {SITE.name} is a business tool and is not meant for children under 18. We do not knowingly
          collect information from children.
        </p>

        <h2>Changes to this policy</h2>
        <p>
          We may update this policy. We will change the date at the top and, for important changes,
          tell account holders by email or in the app.
        </p>

        <h2>Contact</h2>
        <p>
          Questions about privacy? Email {mail}, call <a href={SITE.phoneHref}>{SITE.phone}</a>, or
          see our <Link to="/contact">contact page</Link>.
        </p>
      </div>
    </InfoPage>
  );
}
