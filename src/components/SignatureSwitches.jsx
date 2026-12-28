import { Link } from "react-router-dom";
import { sigShown } from "../signature.js";
import CustomerSignature from "./CustomerSignature.jsx";

function Row({ on, children }) {
  return (
    <div className="flex items-start gap-3 text-sm font-semibold text-ink-mid">
      <span
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${on ? "bg-ok-bg text-ok" : "bg-line-soft text-ink-muted"}`}
        aria-hidden="true"
      >
        {on ? "✓" : "–"}
      </span>
      <span className="min-w-0">{children}</span>
    </div>
  );
}

/**
 * What will print, when this document cannot change it (the server keeps
 * the signature choices for the whole business only): from Settings.
 */
function SignatureSummary({ business, custSig, onCustSig, disabled }) {
  const shown = sigShown(business, undefined);
  const url = business?.signature_url;
  return (
    <div className="flex flex-col gap-4">
      <Row on={shown.own}>
        {shown.own ? "Your signature will be added" : "Your signature will not be added"}
        {shown.own ? (
          <img
            src={url}
            alt="Your signature"
            className="mt-2 block max-h-12 max-w-[200px] rounded-lg border border-line bg-white object-contain p-1.5"
          />
        ) : (
          <span className="block text-xs font-normal text-ink-muted">
            {url ? "It is turned off in Settings." : "You have not added a signature yet."}{" "}
            <Link to="/app/settings" className="font-semibold text-sky-deep underline">
              {url ? "Turn it on" : "Add it in Settings"}
            </Link>
          </span>
        )}
      </Row>
      <Row on={shown.cust}>
        {shown.cust ? "A space for the customer to sign will be added" : "No space for the customer to sign"}
        <span className="block text-xs font-normal text-ink-muted">
          You can change this in Settings.
        </span>
      </Row>
      {shown.cust && onCustSig && (
        <CustomerSignature value={custSig} onChange={onCustSig} disabled={disabled} />
      )}
    </div>
  );
}

/**
 * The two signature switches on the invoice and receipt pages.
 * `sig`: the form's { own, cust } (see signature.js), or undefined when
 * the server cannot store them per document (a summary is shown then).
 * `onChange(sig)`. `custSig`, `onCustSig`: the customer's signature on this
 * document (see CustomerSignature), asked for when their space is printed.
 */
export default function SignatureSwitches({ business, sig, onChange, disabled, custSig, onCustSig }) {
  if (!sig)
    return (
      <SignatureSummary business={business} custSig={custSig} onCustSig={onCustSig} disabled={disabled} />
    );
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
      {shown.cust && onCustSig && (
        <CustomerSignature value={custSig} onChange={onCustSig} disabled={disabled} />
      )}
    </div>
  );
}
