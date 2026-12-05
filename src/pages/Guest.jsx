import AdSlot from "../components/AdSlot.jsx";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import InvoiceForm from "../components/InvoiceForm.jsx";
import InvoicePreview from "../components/InvoicePreview.jsx";
import { downloadBlob, request } from "../api.js";
import { invoicePdfInBrowser } from "../browserPdf.js";
import { inDays, today, uid } from "../lib.js";
import { usePageMeta } from "../usePageMeta.js";

const KEY = "harqtech-invoice-draft";
const blank = () => ({
  from: { name: "Your Business Name", email: "hello@yourbusiness.com" },
  to: { name: "Customer Name", email: "customer@email.com" },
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

export default function Guest() {
  usePageMeta(
    "Free invoice generator",
    "Create a professional invoice online for free. Fill in the form, watch the preview update and download a PDF. No sign-up needed.",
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
          business_details: { name: inv.from.name, email: inv.from.email },
          customer_details: { name: inv.to.name, email: inv.to.email },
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
            <Link
              to="/login"
              className="whitespace-nowrap px-1 py-2 text-sm font-semibold text-white underline"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="btn-outline whitespace-nowrap !border-white/40 !text-white max-sm:px-3 max-sm:py-2 max-sm:text-sm"
            >
              Sign up
            </Link>
            <button
              disabled={busy}
              className="btn-primary whitespace-nowrap max-sm:hidden"
              onClick={downloadPdf}
            >
              {busy ? "Preparing…" : "Download PDF"}
            </button>
          </div>
        </div>
      </header>
      {pdfErr && (
        <p className="bg-[#FDE6E6] px-5 py-2 text-center text-sm text-[#A4201A]">
          {pdfErr}
        </p>
      )}

      <div className="mx-auto flex max-w-7xl gap-2 px-4 pt-4 sm:px-5 lg:hidden">
        {["form", "preview"].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-full border py-2 text-sm font-semibold capitalize ${tab === t ? "border-navy bg-navy text-white" : "border-[#98A2B3] bg-white text-ink-mid"}`}
          >
            {t}
          </button>
        ))}
      </div>

      <main className="mx-auto grid max-w-7xl gap-6 px-4 pb-28 pt-6 sm:px-5 sm:pb-6 lg:grid-cols-2">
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

      {/* Phones: Download PDF sits in a bar at the bottom, as in the mobile design. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 sm:hidden">
        <button
          disabled={busy}
          className="btn-primary h-12 w-full"
          onClick={downloadPdf}
        >
          {busy ? "Preparing…" : "Download PDF"}
        </button>
      </div>
    </div>
  );
}
