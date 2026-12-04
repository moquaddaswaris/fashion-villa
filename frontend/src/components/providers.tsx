"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { apiRequest, getAccessToken, getRefreshToken, setTokens } from "@/lib/api";
import {
  beginTriggerLoading,
  captureActionTrigger,
  captureFormTrigger,
  forceClearTriggerLoading,
  subscribeGlobalActionBusy,
} from "@/lib/action-feedback";
import type { Lang, Role } from "@/lib/i18n";

export interface AuthUser {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  role: Role;
  specialty?: string | null;
  preferredLang: Lang;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  lang: Lang;
  setLang: (l: Lang) => Promise<void>;
  login: (identifier: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  notify: (msg: string, tone?: "success" | "error") => void;
}

const AuthContext = createContextOrNull();
function createContextOrNull() {
  return React.createContext<AuthContextValue | null>(null);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 20_000,
            retry: 1,
          },
        },
      })
  );

  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLangState] = useState<Lang>("EN");
  const [toast, setToast] = useState<{ msg: string; tone: "success" | "error" } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [navBusy, setNavBusy] = useState(false);
  const activeNavTriggerRef = useRef<HTMLElement | null>(null);
  const navSafetyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return subscribeGlobalActionBusy(setActionBusy);
  }, []);

  useEffect(() => {
    const clearNav = () => {
      if (navSafetyTimerRef.current) {
        window.clearTimeout(navSafetyTimerRef.current);
        navSafetyTimerRef.current = null;
      }
      if (activeNavTriggerRef.current) {
        forceClearTriggerLoading(activeNavTriggerRef.current);
        activeNavTriggerRef.current = null;
      }
      setNavBusy(false);
    };

    const handleClickCapture = (event: MouseEvent) => {
      if (!event.isTrusted || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      const interactive = target?.closest<HTMLElement>("button, [role='button'], a[href]");
      if (!interactive) return;
      if ((interactive as HTMLButtonElement).disabled || interactive.getAttribute("aria-disabled") === "true") {
        return;
      }

      captureActionTrigger(interactive);

      if (interactive.tagName === "A") {
        const anchor = interactive as HTMLAnchorElement;
        if (
          anchor.target === "_blank" ||
          anchor.hasAttribute("download") ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        ) {
          return;
        }
        try {
          const nextUrl = new URL(anchor.href, window.location.href);
          if (
            nextUrl.origin === window.location.origin &&
            (nextUrl.pathname !== window.location.pathname || nextUrl.search !== window.location.search)
          ) {
            clearNav();
            activeNavTriggerRef.current = anchor;
            beginTriggerLoading(anchor);
            setNavBusy(true);
            navSafetyTimerRef.current = window.setTimeout(clearNav, 8000);
          }
        } catch {
          // ignore malformed href
        }
      }
    };

    const handleSubmitCapture = (event: SubmitEvent) => {
      if (!event.isTrusted) return;
      const formEl = event.target as HTMLFormElement | null;
      if (!formEl) return;
      captureFormTrigger(formEl, (event.submitter as HTMLElement | null) || null);
    };

    const handleRouteSettled = () => clearNav();

    document.addEventListener("click", handleClickCapture, true);
    document.addEventListener("submit", handleSubmitCapture, true);
    window.addEventListener("fv:route-settled", handleRouteSettled);
    return () => {
      document.removeEventListener("click", handleClickCapture, true);
      document.removeEventListener("submit", handleSubmitCapture, true);
      window.removeEventListener("fv:route-settled", handleRouteSettled);
      clearNav();
    };
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiRequest<{ user: AuthUser }>("/api/auth/me")
      .then((res) => {
        setUser(res.user);
        setLangState(res.user.preferredLang || "EN");
      })
      .catch(() => {
        setTokens(null, null);
      })
      .finally(() => setLoading(false));
  }, []);

  const notify = (msg: string, tone: "success" | "error" = "success") => {
    setToast({ msg, tone });
    setTimeout(() => setToast(null), 3500);
  };

  const login = async (identifier: string, password: string) => {
    const res = await apiRequest<{
      accessToken: string;
      refreshToken: string;
      user: AuthUser;
    }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    });
    setTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
    setLangState(res.user.preferredLang || "EN");
    return res.user;
  };

  const logout = async () => {
    const rt = getRefreshToken();
    if (rt) {
      await apiRequest("/api/auth/logout", {
        method: "POST",
        body: JSON.stringify({ refresh_token: rt }),
      }).catch(() => {});
    }
    setTokens(null, null);
    setUser(null);
    queryClient.clear();
  };

  const setLang = async (next: Lang) => {
    setLangState(next);
    if (user) {
      await apiRequest("/api/auth/language", {
        method: "PATCH",
        body: JSON.stringify({ preferredLang: next }),
      }).catch(() => {});
    }
  };

  return (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={{ user, loading, lang, setLang, login, logout, notify }}>
        <Suspense fallback={null}>
          <RouteTransitionWatcher />
        </Suspense>
        {(actionBusy || navBusy) && (
          <div aria-hidden="true" className="fv-top-progress pointer-events-none fixed inset-x-0 top-0 z-[70]" />
        )}
        {children}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed bottom-5 right-5 z-50 rounded-full px-5 py-3 text-sm font-medium shadow-xl shadow-[#111418]/30 transition-all ${
              toast.tone === "error"
                ? "bg-[#A12335] text-white"
                : "bg-[#111418] text-white border border-dashed border-[#F2CC38]/60"
            }`}
          >
            {toast.msg}
          </div>
        )}
      </AuthContext.Provider>
    </QueryClientProvider>
  );
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside Providers");
  return ctx;
}

function RouteTransitionWatcher() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams?.toString() || "";

  useEffect(() => {
    window.dispatchEvent(new Event("fv:route-settled"));
  }, [pathname, searchKey]);

  return null;
}
