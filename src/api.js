const BASE =
  import.meta.env.VITE_API_URL || "https://harq-api.onrender.com/api/v1";

/** API root, e.g. https://harq-api.onrender.com/api/v1 */
export const API_BASE = BASE;

export class ApiError extends Error {
  constructor(status, error) {
    super(error?.message || "Something went wrong");
    this.status = status;
    this.code = error?.code || "unknown";
    this.details = error?.details || null;
  }
}

const read = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k, v) => {
  try {
    v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  } catch {
    // Storage can be blocked (private mode); the app still works for this visit.
  }
};

export const session = {
  get access() {
    return read("hq_access");
  },
  get refresh() {
    return read("hq_refresh");
  },
  get businessId() {
    return read("hq_business");
  },
  /** True after signing in on the admin sign-in page. */
  get admin() {
    return read("hq_admin") === "1";
  },
  setAdmin(on) {
    write("hq_admin", on ? "1" : null);
  },
  set(tokens) {
    write("hq_access", tokens?.access ?? null);
    write("hq_refresh", tokens?.refresh ?? null);
  },
  setBusiness(id) {
    write("hq_business", id);
  },
  clear() {
    write("hq_access", null);
    write("hq_refresh", null);
    write("hq_business", null);
    write("hq_admin", null);
  },
};

let refreshing = null;
async function refreshTokens() {
  if (!session.refresh) throw new ApiError(401, { code: "not_authenticated" });
  refreshing ??= fetch(`${BASE}/auth/token/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh: session.refresh }),
  })
    .then(async (r) => {
      if (!r.ok) throw new ApiError(r.status, null);
      session.set(await r.json()); // refresh tokens rotate: always store the new one
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/**
 * request('/invoices/', { method, body, as: 'json'|'text'|'blob', auth, query, form })
 */
export async function request(
  path,
  { method = "GET", body, as = "json", auth = true, query, form } = {},
) {
  const qs = query
    ? "?" +
      new URLSearchParams(
        Object.entries(query).filter(([, v]) => v !== "" && v != null),
      )
    : "";
  const go = () => {
    const headers = {};
    if (auth && session.access)
      headers.Authorization = `Bearer ${session.access}`;
    if (auth && session.businessId)
      headers["X-Business-ID"] = session.businessId;
    let payload;
    if (form) payload = form;
    else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    return fetch(`${BASE}${path}${qs}`, { method, headers, body: payload }).catch(
      () => {
        // fetch only rejects when no response arrives: offline, server down,
        // or the browser blocked it (CORS). Show a readable message, not "Failed to fetch".
        throw new ApiError(0, {
          code: "network_error",
          message:
            "Could not reach the Harqtech server. Check your connection and try again in a minute.",
        });
      },
    );
  };

  let res = await go();
  if (res.status === 401 && auth && session.refresh) {
    try {
      await refreshTokens();
      res = await go();
    } catch {
      session.clear();
      window.dispatchEvent(new Event("hq:logout"));
      throw new ApiError(401, {
        code: "not_authenticated",
        message: "Please sign in again.",
      });
    }
  }
  if (!res.ok) {
    let err = null;
    try {
      err = (await res.json()).error;
    } catch {
      // No JSON error body; fall back to the status code alone.
    }
    throw new ApiError(res.status, err);
  }
  if (res.status === 204) return null;
  if (as === "text") return res.text();
  if (as === "blob") return res.blob();
  // Some endpoints answer 200 with an empty body; treat that as null, not an error.
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), {
    href: url,
    download: filename,
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};
