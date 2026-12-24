"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  IndianRupee,
  PlusCircle,
  Scissors,
  Search,
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { WireframePageLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import {
  GARMENT_STAGES,
  ROLE_LABELS,
  STAGE_LABELS,
  getStageActionLabel,
  tr,
  type GarmentStage,
  type Role,
} from "@/lib/i18n";
import { formatDate, formatINR, safeJsonParse } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

function StageCardBackdrop({ stage }: { stage: GarmentStage }) {
  switch (stage) {
    case "ORDER_RECEIVED":
      return (
        <svg
          viewBox="0 0 180 140"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute -right-3 -bottom-3 h-28 w-36 text-[#64748B]"
        >
          <circle cx="136" cy="108" r="54" fill="currentColor" fillOpacity="0.06" />
          <circle cx="136" cy="108" r="36" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1.25" />
          <rect
            x="92"
            y="42"
            width="44"
            height="54"
            rx="10"
            transform="rotate(-10 92 42)"
            fill="currentColor"
            fillOpacity="0.05"
            stroke="currentColor"
            strokeOpacity="0.12"
          />
          <circle cx="72" cy="112" r="2.5" fill="currentColor" fillOpacity="0.18" />
          <circle cx="84" cy="112" r="2.5" fill="currentColor" fillOpacity="0.12" />
        </svg>
      );
    case "CUTTING":
      return (
        <svg
          viewBox="0 0 180 140"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute -right-2 -bottom-2 h-28 w-36 text-[#D97706]"
        >
          <polygon points="180,22 180,140 82,140" fill="currentColor" fillOpacity="0.08" />
          <polygon points="180,58 180,140 118,140" fill="currentColor" fillOpacity="0.09" />
          <line x1="78" y1="132" x2="170" y2="38" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.5" strokeDasharray="4 4" />
          <circle cx="144" cy="106" r="14" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1.25" />
        </svg>
      );
    case "STITCHING":
      return (
        <svg
          viewBox="0 0 180 140"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute -right-2 -bottom-2 h-28 w-36 text-[#1D4ED8]"
        >
          <path
            d="M44 140C68 100 110 108 134 74C152 49 162 28 180 18V140H44Z"
            fill="currentColor"
            fillOpacity="0.07"
          />
          <path
            d="M58 140C82 106 118 114 144 82C160 62 168 44 180 34"
            stroke="currentColor"
            strokeOpacity="0.18"
            strokeWidth="1.5"
          />
          <path
            d="M78 140C98 114 126 120 152 92C164 78 172 64 180 54"
            stroke="currentColor"
            strokeOpacity="0.24"
            strokeWidth="1.25"
            strokeDasharray="4 3"
          />
        </svg>
      );
    case "READY":
      return (
        <svg
          viewBox="0 0 180 140"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute -right-3 -bottom-3 h-28 w-36 text-[#15803D]"
        >
          <circle cx="140" cy="106" r="56" fill="currentColor" fillOpacity="0.07" />
          <circle cx="140" cy="106" r="38" fill="currentColor" fillOpacity="0.06" />
          <circle cx="140" cy="106" r="22" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.5" />
          <path
            d="M70 140A72 72 0 0 1 180 68"
            stroke="currentColor"
            strokeOpacity="0.15"
            strokeWidth="1.25"
          />
        </svg>
      );
    case "DELIVERED":
    default:
      return (
        <svg
          viewBox="0 0 180 140"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute -right-2 -bottom-2 h-28 w-36 text-[#0F172A]"
        >
          <rect
            x="116"
            y="58"
            width="52"
            height="52"
            rx="12"
            transform="rotate(24 116 58)"
            fill="currentColor"
            fillOpacity="0.06"
          />
          <rect
            x="136"
            y="84"
            width="38"
            height="38"
            rx="9"
            transform="rotate(24 136 84)"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="1.25"
          />
          <rect
            x="84"
            y="102"
            width="24"
            height="24"
            rx="6"
            transform="rotate(14 84 102)"
            fill="currentColor"
            fillOpacity="0.05"
          />
        </svg>
      );
  }
}

function useLiveClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  if (!now) return null;

  const dateStr = now.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const timeStr = now.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  return { dateStr, timeStr };
}

function DashboardDateTimeLine({ clock }: { clock: ReturnType<typeof useLiveClock> }) {
  if (!clock) return null;
  return (
    <p
      aria-label="Current studio date and time"
      className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#5B626E]"
    >
      <Clock className="h-3.5 w-3.5 text-[#8A691B]" />
      <span>{clock.dateStr}</span>
      <span className="text-[#CBD5E1]">&bull;</span>
      <span className="font-semibold tabular-nums text-[#111418]">{clock.timeStr}</span>
    </p>
  );
}

export default function DashboardPage() {
  const { user, lang, notify } = useAuth();
  const qc = useQueryClient();
  const router = useRouter();
  const [quickOrderQuery, setQuickOrderQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const searchBoxRef = React.useRef<HTMLDivElement | null>(null);
  const liveClock = useLiveClock();

  useEffect(() => {
    const trimmed = quickOrderQuery.trim();
    if (!trimmed) {
      setDebouncedQuery("");
      return;
    }
    const timer = window.setTimeout(() => setDebouncedQuery(trimmed), 220);
    return () => window.clearTimeout(timer);
  }, [quickOrderQuery]);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  const canQuickSearch = user?.role === "OWNER" || user?.role === "MANAGER";

  const { data: quickResults, isFetching: quickSearching } = useQuery({
    queryKey: ["home-quick-search", user?.id, debouncedQuery],
    queryFn: () =>
      apiRequest<{ orders: any[]; total: number }>(
        `/api/orders?q=${encodeURIComponent(debouncedQuery)}&page=1&pageSize=6`
      ),
    enabled: Boolean(user && canQuickSearch && debouncedQuery.length >= 2),
    staleTime: 15_000,
  });

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-summary", user?.id],
    queryFn: () => apiRequest<any>("/api/dashboard/summary"),
    enabled: !!user,
    refetchInterval: 30_000,
  });

  const advanceMutation = useMutation({
    mutationFn: ({ id, toStage }: { id: string; toStage: string }) =>
      apiRequest(`/api/garments/${id}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ toStage }),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
      notify(lang === "HI" ? "चरण अपडेट हो गया" : "Stage updated");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  if (isLoading || !data) {
    return (
      <AppShell>
        <WireframePageLoader />
      </AppShell>
    );
  }

  // Tailor & Cutting Master Mobile-First Daily Task Dashboard
  if (data.role === "TAILOR" || data.role === "CUTTING_MASTER") {
    const isCuttingMaster = data.role === "CUTTING_MASTER";
    return (
      <AppShell>
        <div className="space-y-6">
          <div className="space-y-1">
            <DashboardDateTimeLine clock={liveClock} />
            <h1 className="font-display text-3xl font-bold">
              {isCuttingMaster ? tr("cuttingQueue", lang) : tr("myTasks", lang)}
            </h1>
            <p className="text-sm text-[#5B626E]">
              {user?.name} • {user?.specialty || (isCuttingMaster ? "Cutting Master" : "Tailor")}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Link href="/app/production" data-no-btn-loading="true" className="block h-full">
              <Card className="h-full cursor-pointer">
                <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
                  <p className="font-mono-tech text-[11px] uppercase text-[#5B626E]">Active Queue</p>
                  <p className="text-2xl font-bold tabular-nums">{data.counts.assignedActive}</p>
                </CardContent>
              </Card>
            </Link>
            <Link href="/app/production?delayed=true" data-no-btn-loading="true" className="block h-full">
              <Card className="h-full cursor-pointer">
                <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
                  <p className="font-mono-tech text-[11px] uppercase text-[#A12335]">{tr("delayed", lang)}</p>
                  <p className="text-2xl font-bold tabular-nums text-[#A12335]">{data.counts.delayed}</p>
                </CardContent>
              </Card>
            </Link>
            <Link href="/app/production?stage=READY" data-no-btn-loading="true" className="block h-full">
              <Card className="h-full cursor-pointer">
                <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
                  <p className="font-mono-tech text-[11px] uppercase text-[#145A3E]">Ready / Done</p>
                  <p className="text-2xl font-bold tabular-nums text-[#145A3E]">{data.counts.completed}</p>
                </CardContent>
              </Card>
            </Link>
            <Link href="/app/production" data-no-btn-loading="true" className="block h-full">
              <Card className="h-full cursor-pointer">
                <CardContent className="flex h-full flex-col justify-between gap-2 p-4">
                  <p className="font-mono-tech text-[11px] uppercase text-[#5B626E]">Reworks</p>
                  <p className="text-2xl font-bold tabular-nums">{data.counts.reworkCount}</p>
                </CardContent>
              </Card>
            </Link>
          </div>

          <div className="space-y-4">
            {data.tasks.map((g: any) => {
              const stageIdx = GARMENT_STAGES.indexOf(g.stage);
              const maxNext = isCuttingMaster ? 2 : GARMENT_STAGES.length - 2;
              const nextStage =
                stageIdx >= 0 && stageIdx < maxNext
                  ? GARMENT_STAGES[stageIdx + 1]
                  : null;
              const snap = safeJsonParse<any>(g.measurementSnapshotJson, {});

              return (
                <Card key={g.id} className={g.isDelayed ? "border-[#A12335]/60" : ""}>
                  <CardContent className="p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-tech text-xs font-bold text-[#1E3246]">{g.garmentCode}</span>
                          {g.order.priority === "URGENT" && <Badge tone="danger">URGENT</Badge>}
                          {g.isDelayed && <Badge tone="danger">{tr("delayed", lang)}</Badge>}
                          {g.hasIssue && <Badge tone="accent">Issue Flagged</Badge>}
                        </div>
                        <h3 className="mt-1 text-lg font-bold">{g.title}</h3>
                        <p className="text-xs text-[#5B626E]">
                          Client: {g.order.customerName} • Due: {formatDate(g.dueDate)}
                        </p>
                      </div>
                      <Badge tone={g.stage === "READY" ? "success" : "info"}>
                        {STAGE_LABELS[g.stage as GarmentStage]?.[lang === "HI" ? "hi" : "en"] || g.stage}
                      </Badge>
                    </div>

                    {g.designNotes && (
                      <p className="rounded-lg bg-[#F4F6F9] px-3 py-2 text-xs text-[#353C47]">
                        <strong>{tr("designNotes", lang)}:</strong> {g.designNotes}
                      </p>
                    )}

                    {snap.measurements && (
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(snap.measurements).map(([k, v]) => (
                          <span key={k} className="rounded-md border border-[#CFD6E0] bg-white px-2.5 py-1 text-xs">
                            <span className="capitalize text-[#5B626E]">{k}:</span> <strong>{String(v)}</strong>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      {nextStage && (
                        <Button
                          variant="accent"
                          size="sm"
                          disabled={advanceMutation.isPending}
                          loading={advanceMutation.isPending && advanceMutation.variables?.id === g.id}
                          loadingText="Updating…"
                          onClick={() => advanceMutation.mutate({ id: g.id, toStage: nextStage })}
                        >
                          {getStageActionLabel(nextStage, user?.role, lang)}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Link href="/app/production">
                        <Button variant="outline" size="sm">
                          <Scissors className="h-3.5 w-3.5" /> Open Production Board
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </AppShell>
    );
  }

  // Owner & Manager Dashboard
  const totalPipelineGarments = Math.max(
    1,
    (data.stagePipeline || []).reduce((acc: number, s: { count: number }) => acc + s.count, 0)
  );

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Bar: Date/Time, Greeting & Main Actions */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <DashboardDateTimeLine clock={liveClock} />
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#111418]">
              {lang === "HI" ? `नमस्ते, ${user?.name}` : `Hello, ${user?.name}`}
            </h1>
            <p className="text-sm text-[#5B626E]">
              {lang === "HI" ? "आज का दुकान सारांश" : "Today's overview for Fashion Villa"}
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2.5 lg:w-auto lg:justify-end">
            <div ref={searchBoxRef} className="relative w-full sm:w-72">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (quickOrderQuery.trim()) {
                    setSearchDropdownOpen(false);
                    router.push(`/app/orders?q=${encodeURIComponent(quickOrderQuery.trim())}`);
                  }
                }}
                className="relative"
              >
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7E8794]" />
                <Input
                  value={quickOrderQuery}
                  onFocus={() => {
                    if (quickOrderQuery.trim().length >= 2) setSearchDropdownOpen(true);
                  }}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuickOrderQuery(val);
                    setSearchDropdownOpen(val.trim().length >= 2);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setSearchDropdownOpen(false);
                  }}
                  placeholder={lang === "HI" ? "नाम, ऑर्डर # या फोन खोजें…" : "Search name, order # or phone…"}
                  aria-label="Search customer name, order number, or phone"
                  className="h-10 min-h-[40px] bg-white pl-9 pr-16 text-sm"
                />
                {quickOrderQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setQuickOrderQuery("");
                      setDebouncedQuery("");
                      setSearchDropdownOpen(false);
                    }}
                    className="absolute right-8 top-1/2 -translate-y-1/2 rounded p-1 text-[#7E8794] hover:text-[#111418]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="submit"
                  aria-label="Search orders"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#1E3246] text-white transition-colors hover:bg-[#111418]"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </form>

              {searchDropdownOpen && quickOrderQuery.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 overflow-hidden rounded-2xl border border-[#DCE3EC] bg-white shadow-xl">
                  <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2 flex items-center justify-between text-[11px] font-semibold text-[#5B626E]">
                    <span>
                      {quickSearching
                        ? "Searching…"
                        : `${quickResults?.total ?? 0} match${(quickResults?.total ?? 0) === 1 ? "" : "es"}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchDropdownOpen(false);
                        router.push(`/app/orders?q=${encodeURIComponent(quickOrderQuery.trim())}`);
                      }}
                      className="text-[#1E3246] hover:underline"
                    >
                      View all &rarr;
                    </button>
                  </div>

                  {quickSearching && !quickResults ? (
                    <div className="px-3.5 py-4 text-xs text-[#64748B]">Searching customers &amp; orders…</div>
                  ) : !quickResults?.orders?.length ? (
                    <div className="px-3.5 py-4 text-xs text-[#64748B]">
                      No orders found for &ldquo;{quickOrderQuery.trim()}&rdquo;.
                    </div>
                  ) : (
                    <div className="max-h-72 divide-y divide-[#EEF2F6] overflow-y-auto">
                      {quickResults.orders.map((o: any) => (
                        <Link
                          key={o.id}
                          href={`/app/orders/${o.id}`}
                          data-no-btn-loading="true"
                          onClick={() => setSearchDropdownOpen(false)}
                          className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-[#F8FAFC]"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#111418]">
                              {o.customer?.name}
                            </p>
                            <p className="truncate text-[11px] text-[#5B626E]">
                              <span className="font-mono-tech font-semibold text-[#1E3246]">{o.orderNumber}</span>
                              {o.customer?.phone ? ` • ${o.customer.phone}` : ""}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-xs font-bold tabular-nums text-[#1E3246]">
                              {Number(o.ledger?.balanceDue ?? 0) > 0 ? formatINR(o.ledger.balanceDue) : "Paid"}
                            </p>
                            <p className="text-[10px] text-[#64748B]">Due {formatDate(o.dueDate)}</p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <Link href="/app/billing" className="shrink-0">
              <Button variant="outline" className="h-10 min-h-[40px] px-4">
                <IndianRupee className="h-4 w-4" /> {lang === "HI" ? "पेमेंट" : "Payments"}
              </Button>
            </Link>
            <Link href="/app/orders/new" className="shrink-0">
              <Button variant="accent" className="h-10 min-h-[40px] px-4">
                <PlusCircle className="h-4 w-4" /> {tr("newOrder", lang)}
              </Button>
            </Link>
          </div>
        </div>

        {/* 4 Essential Shop KPIs (All Clickable Cards) */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Link href="/app/billing" data-no-btn-loading="true" className="group block h-full">
            <Card className="h-full cursor-pointer">
              <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#5B626E]">
                    <span>{tr("todayCashUpi", lang)}</span>
                    <IndianRupee className="h-4 w-4 shrink-0 text-[#1E3246]" />
                  </div>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-[#111418]">{formatINR(data.todayCollection.total)}</p>
                </div>
                <p className="text-xs text-[#5B626E] group-hover:text-[#1E3246]">
                  Cash {formatINR(data.todayCollection.cash)} • UPI {formatINR(data.todayCollection.upi)} &rarr;
                </p>
              </CardContent>
            </Card>
          </Link>

          <Link href="/app/orders" data-no-btn-loading="true" className="group block h-full">
            <Card className="h-full cursor-pointer">
              <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#5B626E]">
                    <span>{tr("openOrders", lang)}</span>
                    <ClipboardList className="h-4 w-4 shrink-0 text-[#1E3246]" />
                  </div>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-[#111418]">{data.counts.openOrders}</p>
                </div>
                <p className="text-xs font-medium text-[#145A3E] group-hover:underline">
                  {data.counts.readyForDelivery} ready for pickup &rarr;
                </p>
              </CardContent>
            </Card>
          </Link>

          <Link href="/app/billing" data-no-btn-loading="true" className="group block h-full">
            <Card className="h-full cursor-pointer">
              <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#5B626E]">
                    <span>{tr("pendingBalances", lang)}</span>
                    <Calendar className="h-4 w-4 shrink-0 text-[#1E3246]" />
                  </div>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-[#111418]">{formatINR(data.counts.pendingBalanceTotal)}</p>
                </div>
                <p className="text-xs font-medium text-[#1E3246] group-hover:underline">
                  Collect payments &rarr;
                </p>
              </CardContent>
            </Card>
          </Link>

          <Link href="/app/orders?due=DELAYED" data-no-btn-loading="true" className="group block h-full">
            <Card className={`h-full cursor-pointer ${data.counts.delayedGarments > 0 ? "border-[#A12335]/60 bg-[#FBECEF]/60" : ""}`}>
              <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#A12335]">
                    <span>{lang === "HI" ? "देर से काम" : "Late Items"}</span>
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#A12335]" />
                  </div>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-[#A12335]">{data.counts.delayedGarments}</p>
                </div>
                <p className="text-xs font-medium text-[#A12335] group-hover:underline">
                  {data.counts.delayedGarments > 0
                    ? `View late items (${data.counts.dueSoonCount || 0} due soon) →`
                    : "All on schedule →"}
                </p>
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* 5-Step Stitching Progress Card */}
        <Card>
          <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-2 space-y-0 px-5 py-4">
            <div className="space-y-0.5">
              <CardTitle className="text-base">
                {lang === "HI" ? "सिलाई काम (5 चरण)" : "Stitching Progress (5 Steps)"}
              </CardTitle>
              <p className="text-xs text-[#5B626E]">
                {lang === "HI"
                  ? "किसी भी चरण पर क्लिक करके कपड़े देखें"
                  : "Tap any stage to filter matching customer clothes"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-dashed border-[#CFD6E0] bg-[#F4F6F9] px-3 py-1 text-xs font-semibold tabular-nums text-[#111418]">
                {(data.stagePipeline || []).reduce((acc: number, s: { count: number }) => acc + s.count, 0)} Total Clothes
              </span>
              <Link href="/app/orders" className="text-xs font-semibold text-[#1E3246] hover:underline whitespace-nowrap">
                View All Orders &rarr;
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 p-5 pt-4">
            {/* Chevron Pipeline Ribbon + Stepper Sequence Pills */}
            <div className="flex flex-wrap items-center gap-3">
              <div
                aria-label="Overall garment stage distribution"
                className="flex h-3 min-w-[180px] flex-1 items-center overflow-hidden rounded-full bg-[#EEF2F6]"
              >
                {(data.stagePipeline || []).map((item: { stage: GarmentStage; count: number }, idx: number) => {
                  const totalReal = (data.stagePipeline || []).reduce(
                    (acc: number, s: { count: number }) => acc + s.count,
                    0
                  );
                  const segColor: Record<GarmentStage, string> = {
                    ORDER_RECEIVED: "#8C9BAE",
                    CUTTING: "#D97706",
                    STITCHING: "#1D4ED8",
                    READY: "#16A34A",
                    DELIVERED: "#0F172A",
                  };
                  const widthPct =
                    totalReal === 0
                      ? 20
                      : item.count > 0
                        ? Math.max(10, (item.count / totalReal) * 100)
                        : idx === 0
                          ? 8
                          : 0;
                  if (widthPct === 0) return null;
                  const clip =
                    idx === 0
                      ? "polygon(0 0, calc(100% - 7px) 0, 100% 50%, calc(100% - 7px) 100%, 0 100%)"
                      : "polygon(0 0, calc(100% - 7px) 0, 100% 50%, calc(100% - 7px) 100%, 0 100%, 7px 50%)";
                  return (
                    <div
                      key={item.stage}
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: totalReal === 0 ? "#CBD5E1" : segColor[item.stage],
                        clipPath: clip,
                        marginLeft: idx > 0 ? "-3px" : undefined,
                      }}
                      title={`${STAGE_LABELS[item.stage]?.en || item.stage}: ${item.count}`}
                      className="h-full transition-all duration-500"
                    />
                  );
                })}
              </div>

              <div className="hidden sm:flex shrink-0 items-center gap-1" aria-label="Stage quick jump">
                {(data.stagePipeline || []).map((item: { stage: GarmentStage; count: number }, idx: number) => {
                  const pillStyles: Record<GarmentStage, string> = {
                    ORDER_RECEIVED: "border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]",
                    CUTTING: "border-[#FCD34D] bg-[#FEF3C7] text-[#B45309]",
                    STITCHING: "border-[#BFDBFE] bg-[#DBEAFE] text-[#1D4ED8]",
                    READY: "border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]",
                    DELIVERED: "border-[#CBD5E1] bg-[#F1F5F9] text-[#0F172A]",
                  };
                  return (
                    <React.Fragment key={item.stage}>
                      {idx > 0 && <span className="text-[11px] text-[#94A3B8]">&rsaquo;</span>}
                      <Link
                        href={`/app/orders?stage=${item.stage}`}
                        title={STAGE_LABELS[item.stage]?.en || item.stage}
                        className={`inline-flex h-6 min-w-[26px] items-center justify-center rounded-md border px-1.5 font-mono-tech text-[11px] font-semibold transition-opacity hover:opacity-80 ${
                          item.count > 0
                            ? pillStyles[item.stage]
                            : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                        }`}
                      >
                        0{idx + 1}
                      </Link>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {/* 5 Stage Cards with Subtle 2D Backgrounds */}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              {(data.stagePipeline || []).map((item: { stage: GarmentStage; count: number }, idx: number) => {
                const pct = Math.min(100, Math.round((item.count / totalPipelineGarments) * 100));
                const stageCfg: Record<
                  GarmentStage,
                  {
                    hintEn: string;
                    hintHi: string;
                    numText: string;
                    unitText: string;
                    labelText: string;
                    pillDot: string;
                    trackBg: string;
                    barBg: string;
                    activeBox: string;
                    idleBox: string;
                  }
                > = {
                  ORDER_RECEIVED: {
                    hintEn: "At Desk / Queue",
                    hintHi: "काउंटर पर",
                    numText: "text-[#334155]",
                    unitText: "text-[#64748B]",
                    labelText: "text-[#334155]",
                    pillDot: "bg-[#64748B]",
                    trackBg: "bg-[#E2E8F0]",
                    barBg: "bg-[#64748B]",
                    activeBox: "border-[#CBD5E1] bg-[#FAFBFD]",
                    idleBox: "border-[#E2E8F0] bg-white",
                  },
                  CUTTING: {
                    hintEn: "Cutting Master",
                    hintHi: "मास्टर कटर",
                    numText: "text-[#C26D0A]",
                    unitText: "text-[#92400E]/75",
                    labelText: "text-[#B45309]",
                    pillDot: "bg-[#D97706]",
                    trackBg: "bg-[#FDE6C4]",
                    barBg: "bg-[#D97706]",
                    activeBox: "border-[#F5D7AC] bg-[#FFF9EF]",
                    idleBox: "border-[#E2E8F0] bg-white",
                  },
                  STITCHING: {
                    hintEn: "With Tailor",
                    hintHi: "दर्जी के पास",
                    numText: "text-[#1D4ED8]",
                    unitText: "text-[#1E40AF]/75",
                    labelText: "text-[#1E40AF]",
                    pillDot: "bg-[#2563EB]",
                    trackBg: "bg-[#DBEAFE]",
                    barBg: "bg-[#2563EB]",
                    activeBox: "border-[#CFE0FC] bg-[#F4F8FF]",
                    idleBox: "border-[#E2E8F0] bg-white",
                  },
                  READY: {
                    hintEn: "Ready for Pickup",
                    hintHi: "पिकअप के लिए तैयार",
                    numText: "text-[#15803D]",
                    unitText: "text-[#166534]/75",
                    labelText: "text-[#15803D]",
                    pillDot: "bg-[#16A34A]",
                    trackBg: "bg-[#DCFCE7]",
                    barBg: "bg-[#16A34A]",
                    activeBox: "border-[#C6F0D6] bg-[#F2FBF6]",
                    idleBox: "border-[#E2E8F0] bg-white",
                  },
                  DELIVERED: {
                    hintEn: "Handed Over",
                    hintHi: "ग्राहक को दिया",
                    numText: "text-[#0F172A]",
                    unitText: "text-[#475569]",
                    labelText: "text-[#0F172A]",
                    pillDot: "bg-[#0F172A]",
                    trackBg: "bg-[#E2E8F0]",
                    barBg: "bg-[#0F172A]",
                    activeBox: "border-[#D6DEE8] bg-[#F8FAFC]",
                    idleBox: "border-[#E2E8F0] bg-white",
                  },
                };
                const meta = stageCfg[item.stage];

                return (
                  <Link
                    key={item.stage}
                    href={`/app/orders?stage=${item.stage}`}
                    data-no-btn-loading="true"
                    className={`group relative flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:border-[#94A3B8] hover:shadow-sm ${
                      idx === 4 ? "col-span-2 md:col-span-1" : ""
                    } ${item.count > 0 ? meta.activeBox : meta.idleBox}`}
                  >
                    <StageCardBackdrop stage={item.stage} />

                    <div className="relative z-10">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`h-1.5 w-6 rounded-full ${item.count > 0 ? meta.barBg : "bg-[#CBD5E1]"}`} />
                        <span className={`font-mono-tech text-[11px] font-semibold tabular-nums ${item.count > 0 ? meta.labelText : "text-[#64748B]"}`}>
                          0{idx + 1} &bull; {pct}%
                        </span>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-baseline gap-1.5">
                          <span className={`text-[28px] font-bold leading-none tabular-nums ${item.count > 0 ? meta.numText : "text-[#334155]"}`}>
                            {item.count}
                          </span>
                          <span className={`text-xs font-medium ${item.count > 0 ? meta.unitText : "text-[#64748B]"}`}>
                            {item.count === 1 ? "cloth" : "clothes"}
                          </span>
                        </div>
                        <p className={`mt-2.5 truncate text-sm font-bold ${item.count > 0 ? meta.labelText : "text-[#1E293B]"} group-hover:underline`}>
                          {STAGE_LABELS[item.stage]?.[lang === "HI" ? "hi" : "en"] || item.stage}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#64748B]">
                          {lang === "HI" ? meta.hintHi : meta.hintEn}
                        </p>
                      </div>
                    </div>

                    <div className={`relative z-10 mt-4 h-1.5 w-full overflow-hidden rounded-full ${meta.trackBg}`}>
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${meta.barBg}`}
                        style={{ width: `${item.count > 0 ? Math.max(12, pct) : 0}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Two Clean Focused Lists: Needs Attention + Workshop & Bookings */}
        <div className="grid items-stretch gap-5 lg:grid-cols-2">
          <Card className="flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 px-5 py-4">
              <CardTitle className="text-base">Needs Attention &amp; Due Soon</CardTitle>
              <Link href="/app/orders?due=DELAYED" className="shrink-0 text-xs font-semibold text-[#A12335] hover:underline whitespace-nowrap">
                View All &rarr;
              </Link>
            </CardHeader>
            <CardContent className="flex-1 space-y-2.5 p-5 pt-4">
              {data.delayedGarments.length === 0 && (data.dueSoonGarments || []).length === 0 ? (
                <div className="flex items-center gap-2 py-2 text-sm text-[#145A3E]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" /> Everything is on schedule.
                </div>
              ) : (
                <>
                  {data.delayedGarments.slice(0, 4).map((g: any) => (
                    <Link
                      key={g.id}
                      href={`/app/orders/${g.orderId}`}
                      data-no-btn-loading="true"
                      className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[#A12335]/45 bg-[#FBECEF]/60 px-3.5 py-2.5 hover:bg-[#FBECEF]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#111418]">{g.title}</p>
                        <p className="truncate text-xs text-[#5B626E]">
                          {g.orderNumber} • {g.customerName}
                        </p>
                      </div>
                      <Badge tone="danger" className="shrink-0">Due {formatDate(g.dueDate)}</Badge>
                    </Link>
                  ))}
                  {(data.dueSoonGarments || []).slice(0, 3).map((g: any) => (
                    <Link
                      key={g.id}
                      href={`/app/orders/${g.orderId}`}
                      data-no-btn-loading="true"
                      className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[#CFD6E0] px-3.5 py-2.5 text-xs hover:bg-[#F4F6F9]"
                    >
                      <span className="flex min-w-0 items-center gap-1.5 font-medium text-[#111418]">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-[#5B626E]" />
                        <span className="truncate">{g.title} ({g.orderNumber})</span>
                      </span>
                      <Badge tone="accent" className="shrink-0">{formatDate(g.dueDate)}</Badge>
                    </Link>
                  ))}
                </>
              )}
            </CardContent>
          </Card>

          <Card className="flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 px-5 py-4">
              <CardTitle className="text-base">Workshop Team &amp; Bookings</CardTitle>
              <Link href="/app/appointments" className="shrink-0 text-xs font-semibold text-[#1E3246] hover:underline whitespace-nowrap">
                {data.counts.pendingAppointments} Pending Bookings &rarr;
              </Link>
            </CardHeader>
            <CardContent className="flex-1 space-y-2.5 p-5 pt-4">
              {data.tailorWorkload.map((t: any) => (
                <div key={t.id} className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[#CFD6E0] px-3.5 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold">{t.name}</p>
                      <span className="shrink-0 rounded bg-[#1E3246]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#1E3246]">
                        {ROLE_LABELS[(t.role || "TAILOR") as Role]?.[lang === "HI" ? "hi" : "en"] || t.role}
                      </span>
                    </div>
                    <p className="truncate text-xs text-[#5B626E]">{t.specialty || "General Stitching"}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge tone="info">{t.activeCount} active</Badge>
                    {t.delayedCount > 0 && <Badge tone="danger">{t.delayedCount} late</Badge>}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Clean Recent Orders (Cards on Mobile, Aligned Clickable List on PC) */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 px-5 py-4">
            <div className="space-y-0.5">
              <CardTitle className="text-base">{lang === "HI" ? "हाल के ऑर्डर" : "Recent Orders"}</CardTitle>
              <p className="text-xs text-[#5B626E]">
                {lang === "HI" ? "विवरण देखने के लिए किसी भी ऑर्डर पर टैप करें" : "Tap any order row to open full details"}
              </p>
            </div>
            <Link href="/app/orders" className="shrink-0 text-xs font-semibold text-[#1E3246] hover:underline whitespace-nowrap">
              {lang === "HI" ? "सभी ऑर्डर →" : "All Orders →"}
            </Link>
          </CardHeader>
          <CardContent className="p-4 sm:p-5 pt-4">
            {(() => {
              const recentRows = (data.recentOrders || []).slice(0, 6).map((o: any) => {
                const balance = Number(o.ledger?.balanceDue ?? 0);
                const count = o.garmentCount ?? 1;
                const statusLabel =
                  STAGE_LABELS[o.status as GarmentStage]?.[lang === "HI" ? "hi" : "en"] ||
                  (o.status === "IN_PROGRESS"
                    ? lang === "HI"
                      ? "काम चालू"
                      : "In Progress"
                    : String(o.status || "").replace(/_/g, " "));
                const statusTone: "success" | "info" | "accent" =
                  o.status === "READY" || o.status === "DELIVERED"
                    ? "success"
                    : o.status === "STITCHING" || o.status === "IN_PROGRESS"
                      ? "info"
                      : "accent";
                return { o, balance, count, statusLabel, statusTone };
              });

              if (recentRows.length === 0) {
                return (
                  <div className="rounded-xl border border-dashed border-[#CFD6E0] bg-[#F8FAFC] px-4 py-6 text-center text-sm text-[#5B626E]">
                    {lang === "HI" ? "अभी कोई ऑर्डर नहीं है।" : "No recent orders yet."}
                  </div>
                );
              }

              return (
                <>
                  {/* Mobile View: Crisp Stacked Cards (Zero Horizontal Scroll) */}
                  <div className="space-y-2.5 md:hidden">
                    {recentRows.map(({ o, balance, count, statusLabel, statusTone }: any) => (
                      <Link
                        key={o.id}
                        href={`/app/orders/${o.id}`}
                        data-no-btn-loading="true"
                        className="block rounded-xl border border-[#DCE3EC] bg-white p-3.5 transition-colors hover:border-[#94A3B8] hover:bg-[#F8FAFC]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-tech text-xs font-bold text-[#1E3246]">{o.orderNumber}</span>
                              <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#475569] tabular-nums">
                                {count} {count === 1 ? "pc" : "pcs"}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-sm font-semibold text-[#111418]">{o.customer?.name}</p>
                            <p className="text-xs text-[#5B626E]">{o.customer?.phone}</p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className={`text-sm font-bold tabular-nums ${balance > 0 ? "text-[#1E3246]" : "text-[#145A3E]"}`}>
                              {balance > 0 ? formatINR(balance) : "Paid"}
                            </p>
                            <p className="text-[10px] font-medium uppercase tracking-wide text-[#64748B]">
                              {balance > 0 ? "Balance" : "Settled"}
                            </p>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-dashed border-[#E2E8F0] pt-2">
                          <span className="text-[11px] text-[#5B626E]">
                            <Clock className="mr-1 inline h-3 w-3 text-[#64748B]" />
                            Due {formatDate(o.dueDate)}
                          </span>
                          <Badge tone={statusTone}>{statusLabel}</Badge>
                        </div>
                      </Link>
                    ))}
                  </div>

                  {/* Desktop / Tablet View: Full-Row Clickable Aligned Grid */}
                  <div className="hidden md:block overflow-hidden rounded-xl border border-[#DCE3EC] bg-white">
                    <div className="grid grid-cols-[108px_minmax(0,1fr)_76px_104px_116px_104px] items-center gap-2.5 border-b border-[#DCE3EC] bg-[#F8FAFC] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[#5B626E]">
                      <span>Order #</span>
                      <span>Customer</span>
                      <span>Clothes</span>
                      <span>Due Date</span>
                      <span>Status</span>
                      <span className="text-right">Balance</span>
                    </div>
                    <div className="divide-y divide-[#E2E8F0]">
                      {recentRows.map(({ o, balance, count, statusLabel, statusTone }: any) => (
                        <Link
                          key={o.id}
                          href={`/app/orders/${o.id}`}
                          data-no-btn-loading="true"
                          className="group grid grid-cols-[108px_minmax(0,1fr)_76px_104px_116px_104px] items-center gap-2.5 px-4 py-3 text-sm transition-colors hover:bg-[#F8FAFC]"
                        >
                          <span className="font-mono-tech font-bold text-[#1E3246] group-hover:underline whitespace-nowrap">
                            {o.orderNumber}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#111418]">{o.customer?.name}</p>
                            <p className="truncate text-xs text-[#5B626E]">{o.customer?.phone}</p>
                          </div>
                          <div>
                            <span className="inline-flex items-center rounded-md bg-[#F1F5F9] px-2 py-0.5 text-xs font-semibold text-[#334155] tabular-nums whitespace-nowrap">
                              {count} {count === 1 ? "pc" : "pcs"}
                            </span>
                          </div>
                          <span className="text-xs font-medium text-[#475569] whitespace-nowrap">
                            {formatDate(o.dueDate)}
                          </span>
                          <div className="whitespace-nowrap">
                            <Badge tone={statusTone}>{statusLabel}</Badge>
                          </div>
                          <div className="text-right whitespace-nowrap">
                            <span className={`font-semibold tabular-nums ${balance > 0 ? "text-[#1E3246]" : "text-[#145A3E]"}`}>
                              {balance > 0 ? formatINR(balance) : "Paid"}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                </>
              );
            })()}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
