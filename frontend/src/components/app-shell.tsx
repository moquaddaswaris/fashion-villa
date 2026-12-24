"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Calendar,
  ClipboardList,
  Globe,
  IndianRupee,
  KeyRound,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Scissors,
  Settings,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { FashionVillaEmblem, FashionVillaLoader } from "@/components/brand-elements";
import { ROLE_LABELS, tr, type DictKey, type Role } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/dialog";

interface NavItem {
  href: string;
  key: DictKey;
  icon: React.ComponentType<{ className?: string }>;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/app", key: "dashboard", icon: LayoutDashboard, roles: ["OWNER", "MANAGER", "CUTTING_MASTER", "TAILOR"] },
  { href: "/app/orders/new", key: "newOrder", icon: PlusCircle, roles: ["OWNER", "MANAGER"] },
  { href: "/app/orders", key: "orders", icon: ClipboardList, roles: ["OWNER", "MANAGER"] },
  { href: "/app/production", key: "production", icon: Scissors, roles: ["CUTTING_MASTER", "TAILOR"] },
  { href: "/app/billing", key: "billing", icon: IndianRupee, roles: ["OWNER", "MANAGER"] },
  { href: "/app/customers", key: "customers", icon: Users, roles: ["OWNER", "MANAGER"] },
  { href: "/app/appointments", key: "appointments", icon: Calendar, roles: ["OWNER", "MANAGER"] },
  { href: "/app/catalogue", key: "catalogue", icon: BookOpen, roles: ["OWNER", "MANAGER"] },
  { href: "/app/staff", key: "staff", icon: UserCog, roles: ["OWNER", "MANAGER"] },
  { href: "/app/reports", key: "reports", icon: BarChart3, roles: ["OWNER", "MANAGER"] },
  { href: "/app/settings", key: "settings", icon: Settings, roles: ["OWNER", "MANAGER"] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, permissions, loading, lang, setLang, logout, notify } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currPwd, setCurrPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [pwdBusy, setPwdBusy] = useState(false);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  useEffect(() => {
    if (!pendingHref) return;
    const t = window.setTimeout(() => setPendingHref(null), 6000);
    return () => window.clearTimeout(t);
  }, [pendingHref]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return <FashionVillaLoader fullScreen label="Loading Fashion Villa Atelier…" />;
  }

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (!item.roles.includes(user.role)) return false;
    if (item.key === "reports" && user.role === "MANAGER" && !permissions.managerCanViewReports) {
      return false;
    }
    return true;
  });
  const dailyKeys: DictKey[] = ["dashboard", "newOrder", "orders", "customers", "production", "billing"];
  const dailyNav = visibleNav.filter((item) => dailyKeys.includes(item.key));
  const manageNav = visibleNav.filter((item) => !dailyKeys.includes(item.key));

  const isRouteActive = (href: string) => {
    if (href === "/app") return pathname === "/app";
    if (href === "/app/orders") {
      return pathname === "/app/orders" || (pathname.startsWith("/app/orders/") && pathname !== "/app/orders/new");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const isNavActive = (href: string) => {
    if (pendingHref) return pendingHref === href;
    return isRouteActive(href);
  };

  const handleNavClick = (href: string) => {
    if (!isRouteActive(href)) {
      setPendingHref(href);
    }
    setMobileOpen(false);
  };

  const renderNavLink = (item: NavItem) => {
    const Icon = item.icon;
    const active = isNavActive(item.href);
    const isPending = pendingHref === item.href && !isRouteActive(item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => handleNavClick(item.href)}
        className={`relative overflow-hidden flex min-h-[38px] items-center gap-3 rounded-xl border px-3 py-2 text-sm font-medium transition-all active:scale-[0.98] ${
          active
            ? "border-[#C8A24A]/45 bg-[#1C2733] text-white shadow-sm shadow-black/25"
            : "border-transparent text-[#B8C2CE] hover:bg-white/[0.06] hover:text-white"
        }`}
      >
        <Icon
          className={`h-4 w-4 shrink-0 transition-colors ${
            active ? "text-[#E6C56E]" : "text-[#8C98A8]"
          }`}
        />
        <span className="truncate">{tr(item.key, lang)}</span>
        {active && (
          <span
            aria-hidden="true"
            className={`ml-auto h-1.5 w-1.5 shrink-0 rounded-full ${
              isPending ? "bg-[#E6C56E] animate-pulse" : "bg-[#E6C56E]/90"
            }`}
          />
        )}
        {isPending && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-2.5 bottom-0 h-[2px] overflow-hidden rounded-full bg-white/10"
          >
            <span className="fv-nav-shimmer block h-full w-1/2 rounded-full" />
          </span>
        )}
      </Link>
    );
  };

  const sidebarContent = (
    <div
      data-no-btn-loading="true"
      className="flex h-full max-h-dvh w-full flex-col overflow-hidden bg-[#111418] text-[#F4F6F9] border-r border-white/10 shadow-2xl shadow-[#111418]/40"
    >
      {/* Brand Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3.5">
        <Link
          href="/app"
          onClick={() => handleNavClick("/app")}
          className="flex min-w-0 items-center gap-3 group"
        >
          <FashionVillaEmblem light className="h-8 w-auto transition-transform group-hover:scale-105" />
          <div className="min-w-0 leading-tight">
            <span className="font-display block truncate text-sm font-semibold tracking-[0.14em] text-white uppercase">
              {tr("shop", lang)}
            </span>
            <span className="block truncate text-[11px] font-medium tracking-wide text-[#9AA6B5]">
              {lang === "HI" ? "डिज़ाइनर स्टूडियो" : "Designer Studio"}
            </span>
          </div>
        </Link>
        <button
          type="button"
          className="lg:hidden rounded-xl border border-white/10 p-2 text-white/75 hover:bg-white/10 hover:text-white"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Sections */}
      <nav
        className="sidebar-scroll flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-4 px-3 py-3.5"
        aria-label="Primary staff navigation"
      >
        <div className="space-y-1">
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7D8998]">
            {lang === "HI" ? "दैनिक काम" : "Daily Work"}
          </p>
          {dailyNav.map(renderNavLink)}
        </div>

        {manageNav.length > 0 && (
          <div className="space-y-1 border-t border-white/10 pt-3.5">
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7D8998]">
              {lang === "HI" ? "दुकान प्रबंधन" : "Shop & Setup"}
            </p>
            {manageNav.map(renderNavLink)}
          </div>
        )}
      </nav>

      {/* Account & Quick Utility Footer */}
      <div className="shrink-0 space-y-2.5 border-t border-white/10 bg-[#0D1014] p-3">
        <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-semibold text-white">{user.name}</p>
            <span className="shrink-0 rounded-md border border-[#C8A24A]/35 bg-[#C8A24A]/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#E6C56E] uppercase">
              {ROLE_LABELS[user.role]?.[lang === "HI" ? "hi" : "en"] || user.role}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <p className="truncate text-[11px] text-[#94A0AF]">
              {user.specialty || user.phone}
            </p>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setPwdOpen(true);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[#E6C56E] hover:bg-white/10 cursor-pointer"
            >
              <KeyRound className="h-3 w-3" /> Password
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => setLang(lang === "EN" ? "HI" : "EN")}
            className="col-span-2 flex h-9 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.03] px-2.5 text-xs font-medium text-[#E5E9F0] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Languages className="h-3.5 w-3.5 text-[#E6C56E]" />
            {lang === "EN" ? "हिंदी" : "English"}
          </button>
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex h-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.03] text-[#C5CDD8] hover:bg-white/10 hover:text-white"
            title={tr("publicSite", lang)}
            aria-label={tr("publicSite", lang)}
          >
            <Globe className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.push("/login");
            }}
            className="flex h-9 items-center justify-center rounded-xl border border-[#A12335]/50 bg-[#A12335]/15 text-[#F5B7C0] hover:bg-[#A12335]/35 hover:text-white cursor-pointer"
            title={tr("signOut", lang)}
            aria-label={tr("signOut", lang)}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  const mobileQuickTabs =
    user.role === "TAILOR" || user.role === "CUTTING_MASTER"
      ? visibleNav.slice(0, 3)
      : [
          visibleNav.find((i) => i.key === "dashboard"),
          visibleNav.find((i) => i.key === "newOrder"),
          visibleNav.find((i) => i.key === "orders"),
          visibleNav.find((i) => i.key === "billing"),
        ].filter((i): i is NavItem => Boolean(i));

  return (
    <div className="flex min-h-screen w-full overflow-x-clip">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 lg:block sticky top-0 h-dvh overflow-hidden">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer with smooth slide & backdrop fade on open/close */}
      <div
        aria-hidden={!mobileOpen}
        className={`no-print fixed inset-0 z-50 flex lg:hidden transition-[visibility] duration-300 motion-reduce:transition-none ${
          mobileOpen ? "visible pointer-events-auto" : "invisible pointer-events-none"
        }`}
      >
        <div
          onClick={() => setMobileOpen(false)}
          className={`fixed inset-0 bg-[#111418]/65 backdrop-blur-xs transition-opacity duration-300 ease-out motion-reduce:transition-none ${
            mobileOpen ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          className={`relative z-10 h-dvh w-72 max-w-[85vw] overflow-hidden transform-gpu transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {sidebarContent}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header Strip */}
        <header className="no-print sticky top-0 z-30 bg-[#F4F6F9]/95 backdrop-blur-md border-b border-dashed border-[#CFD6E0]">
          <div className="flex items-center justify-between px-4 py-2 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-dashed border-[#9BA6B5] bg-white shadow-xs lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex min-w-0 items-center gap-2 lg:hidden">
                <FashionVillaEmblem className="h-7 w-auto" />
                <div className="min-w-0 leading-tight">
                  <span className="block truncate font-semibold tracking-[0.16em] text-xs uppercase">
                    Fashion Villa
                  </span>
                  <span className="block truncate text-[10px] text-[#5B626E]">
                    {lang === "HI" ? "डिज़ाइनर स्टूडियो" : "Designer Studio"}
                  </span>
                </div>
              </div>
              <span className="hidden lg:inline-flex items-center gap-2.5 text-xs font-medium text-[#5B626E]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rotate-45 border border-[#B8943F] bg-[#C8A24A]/35"
                />
                {lang === "HI" ? "फैशन विला • डिज़ाइनर स्टूडियो" : "Fashion Villa • Designer Studio"}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setLang(lang === "EN" ? "HI" : "EN")}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-[#9BA6B5] bg-white px-3 text-xs font-semibold text-[#111418] shadow-xs hover:border-[#111418] cursor-pointer"
              >
                <Languages className="h-3.5 w-3.5 text-[#35506B]" />
                {lang === "EN" ? "हिंदी" : "EN"}
              </button>
              <Link
                href="/"
                className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-[#9BA6B5] bg-white px-3.5 text-xs font-medium text-[#111418] shadow-xs hover:border-[#111418]"
              >
                <Globe className="h-3.5 w-3.5 text-[#35506B]" />
                {lang === "HI" ? "वेबसाइट" : "Website"}
              </Link>
            </div>
          </div>
          <div className="ruler-divider" />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8">{children}</main>

        {/* Mobile Bottom Quick Bar for Easy One-Thumb Use */}
        <nav
          aria-label="Quick mobile navigation"
          className="no-print fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-dashed border-[#CFD6E0] bg-white/95 backdrop-blur-md px-1 py-1.5 lg:hidden shadow-lg"
        >
          {mobileQuickTabs.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href);
            const isPending = pendingHref === item.href && !isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => handleNavClick(item.href)}
                className={`relative overflow-hidden flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-all active:scale-[0.96] ${
                  active ? "text-[#1E3246] bg-[#1E3246]/8 font-semibold" : "text-[#5B626E]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate max-w-[74px]">{tr(item.key, lang)}</span>
                {isPending && (
                  <span aria-hidden="true" className="pointer-events-none absolute inset-x-3 bottom-0.5 h-[2px] overflow-hidden rounded-full bg-[#1E3246]/15">
                    <span className="fv-nav-shimmer block h-full w-1/2 rounded-full" />
                  </span>
                )}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium text-[#5B626E]"
          >
            <Menu className="h-4 w-4" />
            <span>{lang === "HI" ? "मेनू" : "More"}</span>
          </button>
        </nav>

        {/* Minimalist Footer */}
        <footer className="no-print hidden lg:block mt-auto border-t border-dashed border-[#CFD6E0] bg-white/85">
          <div className="ruler-divider" />
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-4 sm:flex-row sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5">
              <FashionVillaEmblem className="h-6 w-auto" />
              <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#111418]">
                Fashion Villa
              </span>
              <span className="text-xs text-[#5B626E]">• We Make According To Your Choice</span>
            </div>
            <p className="text-xs text-[#5B626E]">
              Simple Tailoring Orders, Stitching Tracker &amp; Billing
            </p>
          </div>
        </footer>
      </div>

      <ModalDialog open={pwdOpen} onClose={() => setPwdOpen(false)} title="Change Account Password">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (newPwd.length < 6) {
              notify("New password must be at least 6 characters", "error");
              return;
            }
            if (newPwd !== confirmPwd) {
              notify("New password and confirmation do not match", "error");
              return;
            }
            setPwdBusy(true);
            try {
              const res = await apiRequest<{ message: string }>("/api/auth/change-password", {
                method: "POST",
                body: JSON.stringify({ currentPassword: currPwd, newPassword: newPwd }),
              });
              notify(res.message || "Password updated");
              setCurrPwd("");
              setNewPwd("");
              setConfirmPwd("");
              setPwdOpen(false);
            } catch (err: any) {
              notify(err.message || "Failed to update password", "error");
            } finally {
              setPwdBusy(false);
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-medium">Current Password</label>
            <Input
              type="password"
              required
              autoComplete="current-password"
              value={currPwd}
              onChange={(e) => setCurrPwd(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">New Password (min 6 characters)</label>
            <Input
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Confirm New Password</label>
            <Input
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPwdOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" loading={pwdBusy} loadingText="Updating…">
              Update Password
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
