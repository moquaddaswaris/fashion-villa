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
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  Scissors,
  Settings,
  Shirt,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers";
import { FashionVillaEmblem } from "@/components/brand-elements";
import { tr, type DictKey, type Role } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";

interface NavItem {
  href: string;
  key: DictKey;
  icon: React.ComponentType<{ className?: string }>;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { href: "/app", key: "dashboard", icon: LayoutDashboard, roles: ["OWNER", "MANAGER", "TAILOR"] },
  { href: "/app/orders/new", key: "newOrder", icon: PlusCircle, roles: ["OWNER", "MANAGER"] },
  { href: "/app/orders", key: "orders", icon: ClipboardList, roles: ["OWNER", "MANAGER"] },
  { href: "/app/customers", key: "customers", icon: Users, roles: ["OWNER", "MANAGER"] },
  { href: "/app/production", key: "production", icon: Scissors, roles: ["OWNER", "MANAGER", "TAILOR"] },
  { href: "/app/fabric", key: "fabric", icon: Shirt, roles: ["OWNER", "MANAGER", "TAILOR"] },
  { href: "/app/billing", key: "billing", icon: IndianRupee, roles: ["OWNER", "MANAGER"] },
  { href: "/app/appointments", key: "appointments", icon: Calendar, roles: ["OWNER", "MANAGER"] },
  { href: "/app/catalogue", key: "catalogue", icon: BookOpen, roles: ["OWNER", "MANAGER"] },
  { href: "/app/staff", key: "staff", icon: UserCog, roles: ["OWNER", "MANAGER"] },
  { href: "/app/reports", key: "reports", icon: BarChart3, roles: ["OWNER", "MANAGER"] },
  { href: "/app/settings", key: "settings", icon: Settings, roles: ["OWNER", "MANAGER"] },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, lang, setLang, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9]">
        <div className="text-center">
          <FashionVillaEmblem className="mx-auto h-12 w-12 text-[#111418]" />
          <p className="font-display mt-2 text-3xl font-bold text-[#111418]">StitchVilla</p>
          <p className="font-mono-tech mt-1 text-xs uppercase tracking-widest text-[#5B626E]">
            Loading Fashion Villa Atelier…
          </p>
        </div>
      </div>
    );
  }

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#111418] text-[#F4F6F9] shadow-2xl shadow-[#111418]/40">
      <div>
        <div className="flex items-center justify-between border-b border-dashed border-white/15 px-4 py-3.5">
          <Link href="/app" className="flex items-center gap-2.5 group">
            <FashionVillaEmblem light className="h-8 w-auto transition-transform group-hover:scale-105" />
            <div className="leading-tight">
              <span className="block text-xs font-semibold tracking-[0.2em] text-white uppercase whitespace-nowrap">
                {tr("shop", lang)}
              </span>
              <span className="font-mono-tech block text-[8.5px] tracking-[0.08em] text-[#9EB2C7] uppercase">
                We Make According To Your Choice
              </span>
            </div>
          </Link>
          <button
            type="button"
            className="lg:hidden rounded-lg p-2 text-white/70 hover:bg-white/10"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1 p-3" aria-label="Primary staff navigation">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/app"
                ? pathname === "/app"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex min-h-[42px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-all ${
                  active
                    ? "bg-[#1E3246] text-white border border-dashed border-[#F2CC38]/60 shadow-md shadow-black/30"
                    : "text-[#B8C1CE] hover:bg-white/8 hover:text-white"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#F2CC38]" : ""}`} />
                <span>{tr(item.key, lang)}</span>
                {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#A12335]" />}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-dashed border-white/15 p-4">
        <div className="rounded-xl border border-dashed border-white/15 bg-white/5 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold text-white">{user.name}</p>
            <Badge tone="accent">{user.role}</Badge>
          </div>
          <p className="font-mono-tech mt-0.5 truncate text-[11px] text-[#9AA4B2]">
            {user.specialty || user.phone}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setLang(lang === "EN" ? "HI" : "EN")}
            className="flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-dashed border-white/25 px-3 text-xs font-medium text-white hover:bg-white/10 cursor-pointer"
          >
            <Languages className="h-3.5 w-3.5 text-[#F2CC38]" />
            {lang === "EN" ? "हिंदी" : "English"}
          </button>
          <Link
            href="/"
            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-dashed border-white/25 px-3 text-xs font-medium text-white hover:bg-white/10"
            title={tr("publicSite", lang)}
          >
            <Globe className="h-3.5 w-3.5 text-[#9EB2C7]" />
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.push("/login");
            }}
            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-dashed border-[#A12335]/60 px-3 text-xs font-medium text-[#F5B7C0] hover:bg-[#A12335]/30 cursor-pointer"
            title={tr("signOut", lang)}
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 lg:block sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#111418]/60 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw] h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Atelier Ruler Header Strip */}
        <header className="no-print sticky top-0 z-30 bg-[#F4F6F9]/95 backdrop-blur-md border-b border-dashed border-[#CFD6E0]">
          <div className="flex items-center justify-between px-4 py-2 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-dashed border-[#9BA6B5] bg-white shadow-xs lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-2 lg:hidden">
                <FashionVillaEmblem className="h-7 w-auto" />
                <div className="leading-tight">
                  <span className="block font-semibold tracking-[0.18em] text-xs uppercase whitespace-nowrap">
                    Fashion Villa
                  </span>
                  <span className="font-mono-tech block text-[8px] tracking-[0.08em] text-[#5B626E] uppercase">
                    We Make According To Your Choice
                  </span>
                </div>
              </div>
              <span className="font-mono-tech hidden lg:inline-flex items-center gap-2 text-[11px] uppercase tracking-widest text-[#5B626E]">
                <span className="h-2 w-2 rounded-full bg-[#A12335]" />
                STITCHVILLA ATELIER OS &bull; PRECISION SCALE 0.125 IN
              </span>
            </div>

            <div className="flex items-center gap-2">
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
                Public Site
              </Link>
            </div>
          </div>
          <div className="ruler-divider" />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>

        {/* Minimalist Atelier Footer */}
        <footer className="no-print mt-auto border-t border-dashed border-[#CFD6E0] bg-white/85">
          <div className="ruler-divider" />
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-4 sm:flex-row sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5">
              <FashionVillaEmblem className="h-6 w-auto" />
              <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#111418]">
                Fashion Villa
              </span>
              <span className="text-xs text-[#5B626E]">• StitchVilla</span>
            </div>
            <p className="font-mono-tech text-[11px] uppercase tracking-wider text-[#5B626E]">
              Cut With Precision &bull; Clean Ledger &amp; Custody
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
