import { Link } from "react-router-dom";
import { sigShown } from "../signature.js";

/**
 * The two signature switches on the invoice and receipt pages.
 * `sig`: the form's { own, cust } (see signature.js). `onChange(sig)`.
 */
export default function SignatureSwitches({ business, sig, onChange, disabled }) {
  const shown = sigShown(business, sig);
  const url = business?.signature_url;
  return (
    <div className="flex flex-col gap-4">
      <label className="flex items-start gap-3 text-sm font-semibold text-ink-mid">
        <input
          type="checkbox"
          className="mt-0.5 h-5 w-5 shrink-0 accent-sky-deep"
          checked={shown.own}
          disabled={disabled || !url}
          onChange={(e) => onChange({ ...sig, own: e.target.checked })}
        />
        <span className="min-w-0">
          Add my signature
          {url ? (
            <img
              src={url}
              alt="Your signature"
              className="mt-2 block max-h-12 max-w-[200px] rounded-lg border border-line bg-white object-contain p-1.5"
            />
          ) : (
            <span className="block text-xs font-normal text-ink-muted">
              You have not added a signature yet.{" "}
              <Link to="/app/settings" className="font-semibold text-sky-deep underline">
                Add it in Settings
              </Link>
            </span>
          )}
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm font-semibold text-ink-mid">
        <input
          type="checkbox"
          className="mt-0.5 h-5 w-5 shrink-0 accent-sky-deep"
          checked={shown.cust}
          disabled={disabled}
          onChange={(e) => onChange({ ...sig, cust: e.target.checked })}
        />
        <span>
          Add a space for the customer to sign
          <span className="block text-xs font-normal text-ink-muted">
            Prints a &ldquo;Customer signature&rdquo; line and a &ldquo;Date&rdquo; line at the
            bottom.
          </span>
        </span>
      </label>
    </div>
  );
}
