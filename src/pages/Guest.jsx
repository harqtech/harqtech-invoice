import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import InvoiceForm from "../components/InvoiceForm.jsx";
import InvoicePreview from "../components/InvoicePreview.jsx";
import { downloadBlob, request } from "../api.js";
import { inDays, today, uid } from "../lib.js";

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
    } catch {}
  }, [inv]);

  const downloadPdf = async () => {
    setPdfErr("");
    setBusy(true);
    try {
      const blob = await request("/public/pdf/", {
        method: "POST",
        auth: false,
        as: "blob",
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
      downloadBlob(blob, `${inv.number}.pdf`);
    } catch (e) {
      setPdfErr(
        e.code === "throttled"
          ? "Free limit reached. Sign up to continue."
          : e.message,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen">
      <header className="bg-navy">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3">
          <span className="rounded-[10px] bg-white px-3 py-2 font-display text-lg font-extrabold text-navy">
            Harqtech Invoice
          </span>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="text-sm font-semibold text-white underline"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="btn-outline !border-white/40 !text-white"
            >
              Sign up
            </Link>
            <button
              disabled={busy}
              className="btn-primary"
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

      <div className="mx-auto flex max-w-7xl gap-2 px-5 pt-4 lg:hidden">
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

      <main className="mx-auto grid max-w-7xl gap-6 px-5 py-6 lg:grid-cols-2">
        <div className={`${tab === "form" ? "" : "hidden"} lg:block`}>
          <InvoiceForm inv={inv} setInv={setInv} />
        </div>
        <div className={`${tab === "preview" ? "" : "hidden"} lg:block`}>
          <div className="lg:sticky lg:top-6">
            <InvoicePreview inv={inv} />
          </div>
        </div>
      </main>
    </div>
  );
}
