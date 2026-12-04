import { beginTriggerLoading, consumeApiTrigger, endTriggerLoading } from "@/lib/action-feedback";

const ACCESS_KEY = "stitchvilla_access_token";
const REFRESH_KEY = "stitchvilla_refresh_token";

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_KEY);
}

export function setTokens(accessToken: string | null, refreshToken: string | null) {
  if (typeof window === "undefined") return;
  if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken);
  else localStorage.removeItem(ACCESS_KEY);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  else localStorage.removeItem(REFRESH_KEY);
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

async function tryRefresh(): Promise<string | null> {
  const rt = getRefreshToken();
  if (!rt) return null;
  const res = await fetch(`${API_BASE}/api/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: rt }),
  });
  if (!res.ok) {
    setTokens(null, null);
    return null;
  }
  const data = await res.json();
  setTokens(data.accessToken, data.refreshToken);
  return data.accessToken;
}

export async function apiRequest<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const triggerEl = typeof window !== "undefined" ? consumeApiTrigger(options.method) : null;
  if (triggerEl) beginTriggerLoading(triggerEl);

  try {
    const makeHeaders = (token: string | null) => {
      const h = new Headers(options.headers || {});
      if (!(options.body instanceof FormData) && !h.has("Content-Type")) {
        h.set("Content-Type", "application/json");
      }
      if (token) h.set("Authorization", `Bearer ${token}`);
      return h;
    };

    let token = getAccessToken();
    let res = await fetch(`${API_BASE}${path}`, { ...options, headers: makeHeaders(token) });

    if (res.status === 401 && !path.includes("/api/auth/login") && !path.includes("/api/auth/refresh")) {
      const newToken = await tryRefresh();
      if (newToken) {
        res = await fetch(`${API_BASE}${path}`, { ...options, headers: makeHeaders(newToken) });
      }
    }

    if (!res.ok) {
      let msg = `Request failed (${res.status})`;
      try {
        const err = await res.json();
        msg = err.detail || err.error || msg;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }

    const ct = res.headers.get("content-type") || "";
    if (ct.includes("application/pdf") || ct.includes("spreadsheetml")) {
      return (await res.blob()) as unknown as T;
    }
    if (ct.includes("text/csv")) {
      return (await res.text()) as unknown as T;
    }
    return (await res.json()) as T;
  } finally {
    if (triggerEl) endTriggerLoading(triggerEl);
  }
}

