import { Link } from "react-router-dom";
import InfoPage from "../../components/InfoPage.jsx";
import { SITE } from "../../site.js";
import { usePageMeta } from "../../usePageMeta.js";

export default function About() {
  usePageMeta(
    "About us",
    "Harqtech Invoice helps freelancers, growing companies and large businesses create professional invoices and receipts, get paid and keep track of what they are owed.",
    "/about",
  );
  return (
    <InfoPage
      eyebrow="About us"
      title="Simple, professional invoicing for businesses of every size"
      intro={`${SITE.name} helps freelancers, growing companies and large businesses create invoices and receipts in minutes, get paid, and keep track of what they are owed.`}
    >
      <div className="doc">
        <h2>What we do</h2>
        <p>
          {SITE.name} is an online tool for making, sending and tracking invoices and receipts.
          You can create an invoice without an account: fill in the form, watch the invoice take
          shape as you type, and download a clean PDF. With a free account you can save your
          customers, keep a history of every document, and mark invoices as paid.
        </p>

        <h2>Who it is for</h2>
        <p>
          Freelancers, consultants, shops, agencies, schools, manufacturers, distributors and large
          companies: anyone who bills customers and wants professional invoices and receipts without
          learning accounting software. Companies with several brands or branches can run a
          separate business profile for each on the Pro plan. It works the same on a phone as on a
          computer, so you can send an invoice the moment a job is done.
        </p>

        <h2>What you can do</h2>
        <ul>
          <li>Create invoices and receipts in any major currency, including naira, dollars, pounds and euros.</li>
          <li>Pick a template: three are free, and more come with the paid plans.</li>
          <li>Add discounts and tax, and let the totals work themselves out.</li>
          <li>Download a PDF or print it.</li>
          <li>Save customers and see everything you have billed them.</li>
          <li>See which invoices are paid, pending or overdue.</li>
        </ul>

        <h2>How we keep it free</h2>
        <p>
          The Free plan is supported by ads and adds a small &quot;Created with Harq Invoice&quot;
          footer to documents. The paid Business and Pro plans remove both and unlock premium
          templates. You can see what each plan includes on the <Link to="/pricing">Pricing page</Link>.
        </p>

        <h2>Our approach</h2>
        <ul>
          <li><strong>Simple first.</strong> The tools you need to bill a customer, and nothing that gets in the way.</li>
          <li><strong>Your data is yours.</strong> We use it to run the service, never sell it. Our <Link to="/privacy">privacy policy</Link> explains the details.</li>
          <li><strong>Useful help.</strong> Our <Link to="/guides">guides</Link> cover invoicing basics, from payment terms to adding VAT.</li>
        </ul>

        <h2>Where we are</h2>
        <p>
          {SITE.name} is run by {SITE.company}, based in {SITE.country}. Customers anywhere in the
          world can use it. Paid plans are charged in Nigerian naira through Paystack.
        </p>

        <h2>Get in touch</h2>
        <p>
          Questions, ideas or problems? Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>,
          call <a href={SITE.phoneHref}>{SITE.phone}</a>, or use our{" "}
          <Link to="/contact">contact page</Link>.
        </p>
      </div>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link to="/create" className="btn btn-p btn-lg">
          Create a free invoice
        </Link>
        <Link to="/pricing" className="btn btn-lg">
          See plans
        </Link>
      </div>
    </InfoPage>
  );
}
