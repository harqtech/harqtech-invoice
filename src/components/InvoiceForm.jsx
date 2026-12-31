import { CURRENCIES, money, totals, uid } from "../lib.js";

export default function InvoiceForm({ inv, setInv }) {
  const set = (k) => (e) => setInv({ ...inv, [k]: e.target.value });
  const setItem = (id, k, v) =>
    setInv({
      ...inv,
      items: inv.items.map((i) => (i.id === id ? { ...i, [k]: v } : i)),
    });
  const addItem = () =>
    setInv({
      ...inv,
      items: [...inv.items, { id: uid(), desc: "", qty: 1, price: 0 }],
    });
  const removeItem = (id) =>
    setInv({ ...inv, items: inv.items.filter((i) => i.id !== id) });
  const t = totals(inv.items, inv.discount, inv.tax);

  return (
    <div className="space-y-4">
      <section className="card">
        <h2 className="mb-4 font-bold">Your business</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Business name</label>
            <input
              className="field"
              value={inv.from.name}
              onChange={(e) =>
                setInv({ ...inv, from: { ...inv.from, name: e.target.value } })
              }
            />
          </div>
          <div>
            <label className="label">Email</label>
            <input
              className="field"
              value={inv.from.email}
              onChange={(e) =>
                setInv({ ...inv, from: { ...inv.from, email: e.target.value } })
              }
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="from-address">Company address</label>
            <textarea
              id="from-address"
              rows="2"
              className="field"
              value={inv.from.address || ""}
              onChange={(e) =>
                setInv({ ...inv, from: { ...inv.from, address: e.target.value } })
              }
            />
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="mb-4 font-bold">Bill to</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Customer name</label>
            <input
              className="field"
              value={inv.to.name}
              onChange={(e) =>
                setInv({ ...inv, to: { ...inv.to, name: e.target.value } })
              }
            />
          </div>
          <div>
            <label className="label" htmlFor="to-phone">Phone number</label>
            <input
              id="to-phone"
              type="tel"
              autoComplete="off"
              placeholder="+234 801 234 5678"
              className="field"
              value={inv.to.phone || ""}
              onChange={(e) =>
                setInv({ ...inv, to: { ...inv.to, phone: e.target.value } })
              }
            />
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="mb-4 font-bold">Invoice details</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Number</label>
            <input
              className="field"
              value={inv.number}
              onChange={set("number")}
            />
          </div>
          <div>
            <label className="label">Status</label>
            <select
              className="field"
              value={inv.status}
              onChange={set("status")}
            >
              <option>Pending</option>
              <option>Paid</option>
              <option>Overdue</option>
              <option>Draft</option>
            </select>
          </div>
          <div>
            <label className="label">Issue date</label>
            <input
              type="date"
              className="field"
              value={inv.issued}
              onChange={set("issued")}
            />
          </div>
          <div>
            <label className="label">Due date</label>
            <input
              type="date"
              className="field"
              value={inv.due}
              onChange={set("due")}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Currency</label>
            <select
              className="field"
              value={inv.currency}
              onChange={set("currency")}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}, {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="mb-4 font-bold">Items</h2>
        <div className="space-y-3">
          {inv.items.map((i) => (
            <div key={i.id} className="rounded-xl border border-line p-3">
              <label className="label">Description</label>
              <input
                className="field"
                value={i.desc}
                onChange={(e) => setItem(i.id, "desc", e.target.value)}
              />
              <div className="mt-3 grid grid-cols-[80px_1fr_auto] items-end gap-3">
                <div>
                  <label className="label">Qty</label>
                  <input
                    type="number"
                    min="0"
                    className="field"
                    value={i.qty}
                    onChange={(e) => setItem(i.id, "qty", e.target.value)}
                  />
                </div>
                <div>
                  <label className="label">Price</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="field"
                    value={i.price}
                    onChange={(e) => setItem(i.id, "price", e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(i.id)}
                  className="mb-1 px-2 py-2 text-sm font-semibold text-bad"
                  aria-label="Remove item"
                >
                  Remove
                </button>
              </div>
              <p className="mt-2 text-sm font-semibold">
                {money(
                  (Number(i.qty) || 0) * (Number(i.price) || 0),
                  inv.currency,
                )}
              </p>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={addItem}
          className="mt-3 w-full rounded-[10px] border border-sky-deep bg-sky-soft py-3 font-semibold text-sky-deep"
        >
          + Add item
        </button>
      </section>

      <section className="card">
        <h2 className="mb-4 font-bold">Discount, tax and notes</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Discount (%)</label>
            <input
              type="number"
              min="0"
              className="field"
              value={inv.discount}
              onChange={set("discount")}
            />
          </div>
          <div>
            <label className="label">Tax (%)</label>
            <input
              type="number"
              min="0"
              step="0.1"
              className="field"
              value={inv.tax}
              onChange={set("tax")}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Notes</label>
            <textarea
              rows="3"
              className="field"
              value={inv.notes}
              onChange={set("notes")}
            />
          </div>
        </div>
        <div className="mt-4 flex items-baseline justify-between border-t-2 border-navy-ink pt-3">
          <span className="font-bold">Total due</span>
          <span className="font-display text-2xl font-extrabold text-sky-deep">
            {money(t.total, inv.currency)}
          </span>
        </div>
      </section>
    </div>
  );
}
