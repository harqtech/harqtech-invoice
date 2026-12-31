import AdSlot from "../components/AdSlot.jsx";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import InvoiceForm from "../components/InvoiceForm.jsx";
import InvoicePreview from "../components/InvoicePreview.jsx";
import { downloadBlob, request } from "../api.js";
import { invoicePdfInBrowser } from "../browserPdf.js";
import { inDays, isAdminUser, today, uid } from "../lib.js";
import { usePageMeta } from "../usePageMeta.js";

const KEY = "harqtech-invoice-draft";
const blank = () => ({
  from: { name: "Your Business Name", email: "hello@yourbusiness.com", address: "" },
  to: { name: "Customer Name", phone: "" },
  number: "INV-0001",
  status: "Pending",
  issued: today(),
  due: inDays(14),
  currency: "USD",
  items: [{ id: uid(), desc: "Website design", qty: 1, price: 1200 }],
  discount: 0,
  tax: 7.5,
  notes: "Payment due within 14 days.",
});

/** How to use the generator, under the form: help for visitors and for search engines. */
function HowTo() {
  return (
    <section
      aria-labelledby="how-to"
      className="doc mx-auto w-full max-w-3xl px-4 pb-28 pt-6 sm:px-5 sm:pb-14"
    >
      <h2 id="how-to">How to make an invoice with this free generator</h2>
      <ol>
        <li>Type your business name, email and address at the top, so your customer knows who the invoice is from.</li>
        <li>Add your customer's name and phone number.</li>
        <li>Check the invoice number and the dates. The due date starts 14 days after today, and you can change it.</li>
        <li>Pick the currency, then add each product or service on its own line, with a quantity and a price.</li>
        <li>Add a discount or tax if you need them. Tax is worked out after the discount.</li>
        <li>Use the notes for your payment details and terms, for example your bank account and “Payment due within 14 days”.</li>
        <li>Check the preview, then create a free account to download the PDF.</li>
      </ol>
      <p>
        What you type stays saved in this browser, so you can close the page and carry on later. When
        you sign up, you can also save customers, keep drafts, make receipts, add your logo and
        signature, and see which invoices are paid, pending or overdue.
      </p>
      <h2>What every invoice should include</h2>
      <ul>
        <li>Your business name and contact details, and your customer's</li>
        <li>A unique invoice number, the issue date and the due date</li>
        <li>Each item with its quantity, price and line total</li>
        <li>The subtotal, any discount and tax, and the total due</li>
        <li>How to pay you, and by when</li>
      </ul>
      <p>
        Read our step-by-step guide on{" "}
        <Link to="/guides/how-to-write-an-invoice">how to write an invoice</Link>, or learn{" "}
        <Link to="/guides/add-vat-and-discounts-to-an-invoice">how to add VAT and discounts</Link>{" "}
        with a worked example.
      </p>
      <h2>Questions</h2>
      <h3>Is it really free?</h3>
      <p>
        Yes. You can fill in an invoice and see the preview without an account, and downloading the
        PDF needs only a free account. Paid plans add premium templates, remove the small footer and
        allow more invoices. See <Link to="/pricing">Pricing</Link>.
      </p>
      <h3>Can I make an invoice in naira or dollars?</h3>
      <p>
        Yes. Pick the currency at the top of the form, including naira, US dollars, pounds and
        euros. Every amount on the invoice uses it.
      </p>
      <h3>Does it work on my phone?</h3>
      <p>
        Yes. On a phone, switch between the Form and Preview tabs, and download the PDF from the
        button at the bottom of the screen.
      </p>
    </section>
  );
}

export default function Guest() {
  usePageMeta(
    "Free invoice generator",
    "Create a professional invoice online for free. Fill in the form, watch the preview update, then download the PDF with a free account.",
    "/create",
  );
  const [inv, setInv] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || blank();
    } catch {
      return blank();
    }
  });
  const [tab, setTab] = useState("form"); // mobile only
  const [pdfErr, setPdfErr] = useState("");
  const [busy, setBusy] = useState(false);
  // Downloading needs a free account with a verified email. Visitors can
  // still fill in the form and see the preview.
  const { user } = useAuth();
  const canDownload =
    !!user && (user.is_email_verified !== false || isAdminUser(user));
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(inv));
    } catch {
      // Storage blocked (private mode): the draft just is not kept between visits.
    }
  }, [inv]);

  // The server makes the PDF. When it can't (down, asleep or offline), the
  // browser makes it from the preview instead, so the download always works.
  // Only the free limit ("throttled") stops it.
  const downloadPdf = async () => {
    if (!canDownload) return;
    setPdfErr("");
    setBusy(true);
    const file = `${inv.number || "invoice"}.pdf`;
    try {
      const blob = await request("/public/pdf/", {
        method: "POST",
        auth: false,
        as: "blob",
        timeout: 15000,
        body: {
          business_details: {
            name: inv.from.name,
            email: inv.from.email,
            address_line1: inv.from.address || "",
          },
          customer_details: { name: inv.to.name, phone: inv.to.phone || "" },
          number: inv.number,
          issue_date: inv.issued,
          due_date: inv.due,
          currency: inv.currency,
          tax_label: "Tax",
          tax_rate: String(inv.tax || 0),
          discount_type: "percent",
          discount_value: String(inv.discount || 0),
          notes: inv.notes,
          items: inv.items.map((i) => ({
            description: i.desc || "Item",
            quantity: String(i.qty),
            unit_price: String(i.price),
          })),
        },
      });
      downloadBlob(blob, file);
    } catch (e) {
      if (e.code === "throttled") {
        setPdfErr("Free limit reached. Sign up to continue.");
      } else {
        try {
          downloadBlob(await invoicePdfInBrowser(inv), file);
        } catch {
          setPdfErr("The PDF could not be made. Please try again.");
        }
      }
    } finally {
      setBusy(false);
    }
  };

  // Download PDF, or what to do first: sign up, or verify the email.
  const downloadButton = (cls) =>
    canDownload ? (
      <button disabled={busy} className={cls} onClick={downloadPdf}>
        {busy ? "Preparing…" : "Download PDF"}
      </button>
    ) : user ? (
      <Link to="/app" className={cls}>
        Verify email to download
      </Link>
    ) : (
      <Link to="/register" className={cls}>
        Sign up to download
      </Link>
    );

  return (
    <div className="min-h-screen">
      <header className="bg-navy">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <Link
            to="/"
            className="inline-flex shrink-0 rounded-[10px] bg-white px-2.5 py-1.5"
          >
            <img
              src="/logo.png"
              alt="Harqtech Invoice"
              className="h-7 w-auto sm:h-8"
            />
          </Link>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {user ? (
              <Link
                to="/app"
                className="whitespace-nowrap px-1 py-2 text-sm font-semibold text-white underline"
              >
                Open the app
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="whitespace-nowrap px-1 py-2 text-sm font-semibold text-white underline"
                >
                  Sign in
                </Link>
                {/* Phones only: on wider screens "Sign up to download" sits here. */}
                <Link
                  to="/register"
                  className="btn-outline whitespace-nowrap !border-white/40 !text-white max-sm:px-3 max-sm:py-2 max-sm:text-sm sm:hidden"
                >
                  Sign up
                </Link>
              </>
            )}
            {downloadButton("btn-primary whitespace-nowrap max-sm:hidden")}
          </div>
        </div>
      </header>
      {!canDownload && (
        <p className="border-b border-line bg-sky-soft px-5 py-2.5 text-center text-sm text-ink-mid">
          {user ? (
            <>
              Verify your email address to download your invoice.{" "}
              <Link to="/app" className="font-semibold text-sky-deep underline">
                Verify now
              </Link>
            </>
          ) : (
            <>
              Create a free account to download your invoice. What you type here
              stays saved on this device.{" "}
              <Link to="/register" className="font-semibold text-sky-deep underline">
                Sign up free
              </Link>
            </>
          )}
        </p>
      )}
      {pdfErr && (
        <p className="bg-bad-bg px-5 py-2 text-center text-sm text-bad">
          {pdfErr}
        </p>
      )}

      <div className="mx-auto flex max-w-7xl gap-2 px-4 pt-4 sm:px-5 lg:hidden">
        {["form", "preview"].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-full border py-2 text-sm font-semibold capitalize ${tab === t ? "pill-on" : "border-line-strong bg-surface text-ink-mid"}`}
          >
            {t}
          </button>
        ))}
      </div>

      <main className="mx-auto grid max-w-7xl gap-6 px-4 pb-6 pt-6 sm:px-5 lg:grid-cols-2">
        <div className={`${tab === "form" ? "" : "hidden"} min-w-0 lg:block`}>
          <InvoiceForm inv={inv} setInv={setInv} />
        </div>
        <div className={`${tab === "preview" ? "" : "hidden"} min-w-0 lg:block`}>
          <div className="lg:sticky lg:top-6">
            <InvoicePreview inv={inv} />
            <AdSlot placement="generator-below-preview" className="mt-5" />
          </div>
        </div>
      </main>

      <HowTo />

      {/* Phones: Download PDF sits in a bar at the bottom, as in the mobile design. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 sm:hidden">
        {downloadButton("btn-primary h-12 w-full")}
      </div>
    </div>
  );
}
