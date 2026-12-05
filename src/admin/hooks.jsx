import { useCallback, useEffect, useState } from "react";
import { request } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { isSuperuser } from "../lib.js";
import { DJANGO_ADMIN_URL, PAGE_SIZE, listOf } from "./data.js";

/**
 * GET an API path. Re-fetches when path or opts change. Returns
 * { data, error, loading }. While a new answer loads, the last data stays
 * (lists dim instead of blanking; saved messages stay on screen).
 */
export function useApi(path, opts) {
  const [state, setState] = useState({ key: null });
  const key = path ? JSON.stringify([path, opts || {}]) : null;
  useEffect(() => {
    if (!key) return;
    let live = true;
    const [p, o] = JSON.parse(key);
    request(p, o)
      .then((data) => live && setState({ key, data, error: null }))
      .catch((error) => live && setState({ key, data: null, error }));
    return () => {
      live = false;
    };
  }, [key]);
  const loading = Boolean(key) && state.key !== key;
  return { data: state.data ?? null, error: loading ? null : state.error, loading };
}

/** Calls an admin endpoint: adminCall("/users/5/grant-plan/", { method: "POST", body }). */
export const adminCall = (path, opts) => request(`/admin${path}`, opts);

/**
 * GET an admin endpoint (/api/v1/admin/...). `missing` is true while the
 * server does not have the admin API (404), so pages can say so plainly.
 * Pass a changing `tick` to load again after an action. A null path skips.
 */
export function useAdmin(path, query, tick = 0) {
  const { data, error, loading } = useApi(path ? `/admin${path}` : null, { query, tick });
  const missing = Boolean(error && (error.status === 404 || error.status === 405));
  return { data, loading, missing, error: missing ? null : error };
}

/**
 * A paginated admin list (?page=, ?page_size=). Going back to page 1 happens
 * by itself when the filters change.
 */
export function useAdminList(path, filters, tick = 0) {
  const key = JSON.stringify(filters || {});
  const [pg, setPg] = useState({ key, page: 1 });
  const page = pg.key === key ? pg.page : 1;
  const setPage = useCallback((p) => setPg({ key, page: p }), [key]);
  const res = useAdmin(
    path,
    { ...filters, page: page > 1 ? page : undefined, page_size: PAGE_SIZE },
    tick,
  );
  return { ...res, rows: listOf(res.data), page, setPage };
}

/** The value, once it has stopped changing for `ms` (for search boxes). */
export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** What the signed-in admin may do: staff read, superusers also change. */
export function useRole() {
  const { user } = useAuth();
  return { me: user, superuser: isSuperuser(user) };
}

/**
 * Runs admin actions: busy label, error and success message.
 * run("grant", async () => { ...; return "Done." })
 */
export function useAction() {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState(null);
  const [ok, setOk] = useState("");
  const run = useCallback(async (label, fn) => {
    setBusy(label);
    setError(null);
    setOk("");
    try {
      const msg = await fn();
      if (typeof msg === "string") setOk(msg);
      return true;
    } catch (e) {
      setError(e);
      return false;
    } finally {
      setBusy("");
    }
  }, []);
  const clear = useCallback(() => {
    setError(null);
    setOk("");
  }, []);
  return { busy, error, ok, run, clear };
}

/**
 * For Ads and Support, which have no backend yet.
 * Returns [noticeElement, show(actionName, djangoAdminLink?)].
 */
export function useNotConnected() {
  const [what, setWhat] = useState("");
  const [href, setHref] = useState(DJANGO_ADMIN_URL);
  const show = useCallback((action, link) => {
    setWhat(action);
    setHref(link || DJANGO_ADMIN_URL);
  }, []);
  const el = what ? (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FDE68A] bg-[#FFF8E1] px-4 py-3 text-sm text-[#7A4B00]"
      role="status"
    >
      <span>
        <strong>{what}</strong> is not connected yet: the server has no
        endpoint for it.
      </span>
      <span className="flex items-center gap-3">
        <a href={href} target="_blank" rel="noreferrer" className="font-semibold underline">
          Open Django admin
        </a>
        <button
          type="button"
          className="font-semibold text-ink-muted hover:text-ink"
          onClick={() => setWhat("")}
          aria-label="Dismiss"
        >
          ✕
        </button>
      </span>
    </div>
  ) : null;
  return [el, show];
}
