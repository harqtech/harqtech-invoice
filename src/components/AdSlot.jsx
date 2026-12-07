import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { adsEnabledFor } from "../lib.js";

// Google AdSense. The publisher ID is Harqtech's (VITE_ADSENSE_CLIENT replaces
// it). Real ads start once an ad unit is set: VITE_ADSENSE_SLOT = 1234567890
// (Ads -> By ad unit -> Display ads in AdSense). Until then each slot shows a
// Harqtech upgrade promotion instead.
const CLIENT = import.meta.env.VITE_ADSENSE_CLIENT || "ca-pub-4297631537540138";
const SLOT = import.meta.env.VITE_ADSENSE_SLOT;
const NETWORK = Boolean(CLIENT && SLOT);

let scriptAdded = false;
function loadAdSense() {
  if (scriptAdded || !CLIENT) return;
  scriptAdded = true;
  // index.html already carries the AdSense snippet (see vite.config.js).
  if (document.querySelector('script[src*="adsbygoogle.js"]')) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`;
  s.crossOrigin = "anonymous";
  document.head.appendChild(s);
}

/** Our own promotion, shown when no ad network is set up. */
function HouseAd() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-line bg-sky-tint px-5 py-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="font-semibold text-navy-ink">Go ad-free with Business</span>
        <span className="text-sm text-ink-muted">
          Remove ads and the Harqtech footer, and unlock premium templates.
        </span>
      </div>
      <Link to="/pricing" className="btn btn-p h-10 text-sm">
        See plans
      </Link>
    </div>
  );
}

/**
 * An ad space. Only shows for people who should see ads: visitors without an
 * account and accounts whose plan has show_ads (the Free plan). Paid plans and
 * admins never see it.
 * `placement` names the spot (for reporting), e.g. "dashboard-sidebar".
 * `fallback={false}`: show nothing (instead of the Harqtech promotion) while no
 * ad network is set up, for spots that already have an upgrade box nearby.
 */
export default function AdSlot({ placement, className = "", fallback = true }) {
  const { user, loading } = useAuth();
  const show = !loading && adsEnabledFor(user) && (NETWORK || fallback);

  useEffect(() => {
    if (!show || !NETWORK) return;
    loadAdSense();
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers or a slot that is not ready yet: leave the space empty.
    }
  }, [show]);

  if (!show) return null;
  return (
    <aside
      aria-label={NETWORK ? "Advertisement" : "Harqtech promotion"}
      data-ad-placement={placement}
      className={`flex flex-col gap-1.5 ${className}`}
    >
      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
        {NETWORK ? "Advertisement" : "From Harqtech"}
      </span>
      {NETWORK ? (
        <ins
          className="adsbygoogle block min-h-[90px] w-full overflow-hidden rounded-xl"
          style={{ display: "block" }}
          data-ad-client={CLIENT}
          data-ad-slot={SLOT}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      ) : (
        <HouseAd />
      )}
    </aside>
  );
}
