import { beginTriggerLoading, consumeApiTrigger, endTriggerLoading } from "@/lib/action-feedback";

const ACCESS_KEY = "stitchvilla_access_token";
const REFRESH_KEY = "stitchvilla_refresh_token";
const USER_KEY = "stitchvilla_user_snapshot";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_KEY);
}

export function getCachedUser<T = any>(): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function setCachedUser(user: unknown | null) {
  if (typeof window === "undefined") return;
  if (user) {
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch {
      // ignore storage quota errors
    }
  } else {
    localStorage.removeItem(USER_KEY);
  }
}

export function setTokens(accessToken: string | null, refreshToken: string | null) {
  if (typeof window === "undefined") return;
  if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken);
  else localStorage.removeItem(ACCESS_KEY);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  else {
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
  }
}

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

let inflightRefresh: Promise<string | null> | null = null;

async function performRefresh(): Promise<string | null> {
  const rt = getRefreshToken();
  if (!rt) return null;
  try {
    const res = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: rt }),
    });
    if (res.status === 401 || res.status === 403) {
      setTokens(null, null);
      return null;
    }
    if (!res.ok) {
      // Keep tokens on transient 5xx / server wakeups
      return null;
    }
    const data = await res.json();
    setTokens(data.accessToken, data.refreshToken);
    if (data.user) setCachedUser(data.user);
    return data.accessToken;
  } catch {
    // Keep tokens when offline or network drops briefly
    return null;
  }
}

export async function tryRefresh(): Promise<string | null> {
  if (!inflightRefresh) {
    inflightRefresh = performRefresh().finally(() => {
      inflightRefresh = null;
    });
  }
  return inflightRefresh;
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
    if (!token && !path.includes("/api/auth/login") && !path.includes("/api/auth/refresh") && getRefreshToken()) {
      token = await tryRefresh();
    }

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
      throw new ApiError(msg, res.status);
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
