import { useCallback, useEffect, useState } from "react";
import { request } from "../api.js";
import { DJANGO_ADMIN_URL } from "./data.js";

/** GET an API path. Re-fetches when path or opts change. Returns { data, error, loading }. */
export function useApi(path, opts) {
  const [state, setState] = useState({ key: null });
  const key = JSON.stringify([path, opts || {}]);
  useEffect(() => {
    let live = true;
    const [p, o] = JSON.parse(key);
    request(p, o)
      .then((data) => live && setState({ key, data, error: null }))
      .catch((error) => live && setState({ key, data: null, error }));
    return () => {
      live = false;
    };
  }, [key]);
  const loading = state.key !== key;
  return { data: loading ? null : state.data, error: loading ? null : state.error, loading };
}

/**
 * GET a backend admin endpoint (/api/v1/admin/...; see backend-addon/README.md).
 * `live` is true once it answers. While the backend does not have these
 * endpoints yet (404), `missing` is true and pages fall back to sample data.
 * Pass a changing `tick` to load again after an action.
 */
export function useAdmin(path, query, tick = 0) {
  const { data, error, loading } = useApi(`/admin${path}`, { query, tick });
  const missing = Boolean(error && (error.status === 404 || error.status === 405));
  return {
    data,
    loading,
    missing,
    live: Boolean(data) && !missing,
    error: missing ? null : error,
  };
}

/** Real plans from GET /plans/, keyed by code: { free, business, pro }. */
export function usePlans() {
  const { data } = useApi("/plans/", { auth: false });
  const byCode = {};
  (Array.isArray(data) ? data : data?.results || []).forEach((p) => {
    byCode[String(p.code).toLowerCase()] = p;
  });
  return byCode;
}

/**
 * For buttons that need an admin endpoint the API does not have yet.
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
        <strong>{what}</strong> is not connected yet: the API has no admin
        endpoints. Make this change in Django admin for now.
      </span>
      <span className="flex items-center gap-3">
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="font-semibold underline"
        >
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
