"use client";

import React, { useState } from "react";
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
  MessageSquare,
  PlusCircle,
  Scissors,
  Search,
  ShieldCheck,
  Shirt,
  UserPlus,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FashionVillaLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { GARMENT_STAGES, STAGE_LABELS, tr, type GarmentStage } from "@/lib/i18n";
import { formatDate, formatINR, safeJsonParse } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function DashboardPage() {
  const { user, lang, notify } = useAuth();
  const qc = useQueryClient();
  const router = useRouter();
  const [quickOrderQuery, setQuickOrderQuery] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-summary"],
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
      notify(lang === "HI" ? "चरण अपडेट हो गया" : "Stage updated");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  if (isLoading || !data) {
    return (
      <AppShell>
        <FashionVillaLoader label="Loading workshop dashboard…" />
      </AppShell>
    );
  }

  // Tailor Mobile-First Daily Task Dashboard
  if (data.role === "TAILOR") {
    return (
      <AppShell>
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-3xl font-bold">{tr("myTasks", lang)}</h1>
            <p className="text-sm text-[#5B626E]">
              {user?.name} • {user?.specialty}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <p className="font-mono-tech text-[11px] uppercase text-[#5B626E]">Active Assigned</p>
                <p className="mt-1 text-2xl font-bold">{data.counts.assignedActive}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="font-mono-tech text-[11px] uppercase text-[#A12335]">{tr("delayed", lang)}</p>
                <p className="mt-1 text-2xl font-bold text-[#A12335]">{data.counts.delayed}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="font-mono-tech text-[11px] uppercase text-[#145A3E]">Ready / Done</p>
                <p className="mt-1 text-2xl font-bold text-[#145A3E]">{data.counts.completed}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="font-mono-tech text-[11px] uppercase text-[#5B626E]">Reworks</p>
                <p className="mt-1 text-2xl font-bold">{data.counts.reworkCount}</p>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            {data.tasks.map((g: any) => {
              const stageIdx = GARMENT_STAGES.indexOf(g.stage);
              const nextStage =
                stageIdx >= 0 && stageIdx < GARMENT_STAGES.length - 2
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
                          onClick={() => advanceMutation.mutate({ id: g.id, toStage: nextStage })}
                        >
                          {tr("nextStage", lang)}:{" "}
                          {STAGE_LABELS[nextStage][lang === "HI" ? "hi" : "en"]}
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

  // Owner & Manager Main Dashboard
  return (
    <AppShell>
      <div className="space-y-6">
        {/* Top Greeting & Easy Search / Quick Actions */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#A12335]">
              {lang === "HI" ? "आज का शॉप सारांश" : "Today's Shop Summary"} &bull; {user?.role}
            </span>
            <h1 className="font-display mt-0.5 text-2xl sm:text-4xl font-bold text-[#111418]">
              {lang === "HI" ? `नमस्ते, ${user?.name}` : `Hello, ${user?.name}`}
            </h1>
            <p className="text-sm text-[#5B626E]">
              {data.counts.totalCustomers} {lang === "HI" ? "ग्राहक" : "customers"} •{" "}
              {data.counts.totalOrders} {lang === "HI" ? "कुल ऑर्डर" : "total orders"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (quickOrderQuery.trim()) {
                  router.push(`/app/orders?q=${encodeURIComponent(quickOrderQuery.trim())}`);
                }
              }}
              className="relative w-full sm:w-56"
            >
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#7E8794]" />
              <Input
                value={quickOrderQuery}
                onChange={(e) => setQuickOrderQuery(e.target.value)}
                placeholder={lang === "HI" ? "ऑर्डर # या नाम खोजें…" : "Find order # or customer…"}
                aria-label="Quick search order or client"
                className="min-h-[40px] pl-9 text-sm bg-white"
              />
            </form>
            <Link href="/app/customers">
              <Button variant="outline" size="sm">
                <UserPlus className="h-4 w-4" /> {tr("customers", lang)}
              </Button>
            </Link>
            <Link href="/app/billing">
              <Button variant="outline" size="sm">
                <IndianRupee className="h-4 w-4" /> {lang === "HI" ? "पेमेंट लें" : "Payments"}
              </Button>
            </Link>
            <Link href="/app/orders/new">
              <Button variant="accent">
                <PlusCircle className="h-4 w-4" /> {tr("newOrder", lang)}
              </Button>
            </Link>
          </div>
        </div>

        {/* 4 Simple Summary Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#5B626E]">
                <span>{tr("todayCashUpi", lang)}</span>
                <IndianRupee className="h-4 w-4 text-[#1E3246]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#111418]">{formatINR(data.todayCollection.total)}</p>
              <p className="mt-1 text-xs text-[#5B626E]">
                Cash {formatINR(data.todayCollection.cash)} • UPI {formatINR(data.todayCollection.upi)}
              </p>
              <p className="mt-1 text-xs font-medium text-[#145A3E]">
                In Cashbox: {formatINR(data.todayCollection.cashInDrawer)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#5B626E]">
                <span>{tr("openOrders", lang)}</span>
                <ClipboardList className="h-4 w-4 text-[#1E3246]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#111418]">{data.counts.openOrders}</p>
              <p className="mt-1 text-xs text-[#145A3E] font-medium">
                {data.counts.readyForDelivery} ready for pickup • {data.counts.dueSoonCount} due in 2 days
              </p>
              <Link href="/app/orders" className="mt-1 inline-block text-xs font-medium underline text-[#1E3246]">
                View all orders &rarr;
              </Link>
            </CardContent>
          </Card>

          <Card className={data.counts.delayedGarments > 0 ? "border-[#A12335]/60 bg-[#FBECEF]/60" : ""}>
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#A12335]">
                <span>Late / Needs Attention</span>
                <AlertTriangle className="h-4 w-4 text-[#A12335]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#A12335]">{data.counts.delayedGarments}</p>
              <p className="mt-1 text-xs text-[#A12335]">
                {data.counts.issueGarments} flagged issue(s)
              </p>
              <Link href="/app/production?delayed=true" className="mt-1 inline-block text-xs font-medium underline text-[#A12335]">
                Check late items &rarr;
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#5B626E]">
                <span>{tr("pendingBalances", lang)}</span>
                <Calendar className="h-4 w-4 text-[#1E3246]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#111418]">{formatINR(data.counts.pendingBalanceTotal)}</p>
              <p className="mt-1 text-xs text-[#5B626E]">
                {data.counts.pendingAppointments} booking(s) • {data.counts.newEnquiries} question(s)
              </p>
              <Link href="/app/billing" className="mt-1 inline-block text-xs font-medium underline text-[#1E3246]">
                Collect payments &rarr;
              </Link>
            </CardContent>
          </Card>
        </div>

        {/* Simple 5-Step Progress */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>{lang === "HI" ? "सिलाई काम की स्थिति (5 चरण)" : "Where Garments Are Right Now (5 Steps)"}</CardTitle>
              <p className="text-xs text-[#5B626E]">Tap any step to open only those clothes</p>
            </div>
            <Link href="/app/production" className="text-xs font-semibold text-[#1E3246] hover:underline">
              Open Stitching Work &rarr;
            </Link>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {(data.stagePipeline || []).map((item: { stage: GarmentStage; count: number }, idx: number) => (
                <Link
                  key={item.stage}
                  href={`/app/production?stage=${item.stage}`}
                  className={`rounded-xl border border-dashed p-3 text-center transition-all hover:border-[#111418] ${
                    item.count > 0
                      ? "border-[#35506B]/60 bg-[#F4F6F9] shadow-xs"
                      : "border-[#CFD6E0] bg-white opacity-75"
                  }`}
                >
                  <p className="text-[10px] font-semibold uppercase text-[#5B626E]">Step {idx + 1}</p>
                  <p className="mt-0.5 text-2xl font-bold text-[#111418]">{item.count}</p>
                  <p className="mt-1 text-xs font-medium leading-tight text-[#111418]">
                    {STAGE_LABELS[item.stage]?.[lang === "HI" ? "hi" : "en"] || item.stage}
                  </p>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Delayed Watchlist, Due Soon & Tailor Workload */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Delayed &amp; Urgent Queue</CardTitle>
              <Link href="/app/production?delayed=true" className="text-xs font-semibold text-[#A12335] hover:underline">
                View All &rarr;
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.delayedGarments.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-[#145A3E]">
                  <CheckCircle2 className="h-4 w-4" /> All active garments are on schedule.
                </div>
              ) : (
                data.delayedGarments.map((g: any) => (
                  <Link
                    key={g.id}
                    href={`/app/orders/${g.orderId}`}
                    className="flex items-center justify-between rounded-xl border border-dashed border-[#A12335]/45 bg-[#FBECEF]/60 p-3 hover:bg-[#FBECEF]"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#111418]">{g.title}</p>
                      <p className="text-xs text-[#5B626E]">
                        {g.orderNumber} • {g.customerName} • {g.assignedTailorName}
                      </p>
                    </div>
                    <Badge tone="danger">Due {formatDate(g.dueDate)}</Badge>
                  </Link>
                ))
              )}

              {(data.dueSoonGarments || []).length > 0 && (
                <div className="pt-3 border-t border-dashed border-[#CFD6E0] space-y-2">
                  <p className="font-mono-tech text-[11px] uppercase text-[#5B626E]">
                    <Clock className="inline h-3 w-3 mr-1" /> Due Within 48 Hours
                  </p>
                  {data.dueSoonGarments.map((g: any) => (
                    <Link
                      key={g.id}
                      href={`/app/orders/${g.orderId}`}
                      className="flex items-center justify-between rounded-xl border border-dashed border-[#CFD6E0] p-2.5 text-xs hover:bg-[#F4F6F9]"
                    >
                      <span className="font-medium text-[#111418]">
                        {g.title} ({g.orderNumber})
                      </span>
                      <Badge tone="accent">{formatDate(g.dueDate)}</Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Tailor Workload */}
          <Card className="lg:col-span-4">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Tailors Today</CardTitle>
              <Link href="/app/staff" className="text-xs font-semibold text-[#1E3246] hover:underline">
                Staff &rarr;
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.tailorWorkload.map((t: any) => (
                <div key={t.id} className="flex items-center justify-between rounded-xl border border-dashed border-[#CFD6E0] p-3">
                  <div className="min-w-0 pr-2">
                    <p className="truncate text-sm font-semibold">{t.name}</p>
                    <p className="truncate text-xs text-[#5B626E]">{t.specialty}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Badge tone="info">{t.activeCount} active</Badge>
                    {t.delayedCount > 0 && <Badge tone="danger">{t.delayedCount} late</Badge>}
                  </div>
                </div>
              ))}
              <div className="pt-2 border-t border-dashed border-[#CFD6E0] flex items-center justify-between text-xs">
                <span className="text-[#5B626E] flex items-center gap-1.5">
                  <Shirt className="h-3.5 w-3.5 text-[#35506B]" /> Fabric To Confirm
                </span>
                <Link href="/app/fabric" className="font-semibold text-[#1E3246] hover:underline">
                  {data.counts.pendingFabricAck} item(s)
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Bookings & Customer Questions */}
          <Card className="lg:col-span-3">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Bookings &amp; Inbox</CardTitle>
              <Link href="/app/appointments" className="text-xs font-semibold text-[#1E3246] hover:underline">
                Open &rarr;
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {(data.upcomingAppointments || []).map((a: any) => (
                <div key={a.id} className="rounded-xl border border-dashed border-[#CFD6E0] p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#111418]">{a.customerName}</span>
                    <Badge tone={a.status === "CONFIRMED" ? "success" : "accent"}>{a.status}</Badge>
                  </div>
                  <p className="mt-1 text-[#5B626E]">
                    {a.serviceType} • {a.preferredDate}
                  </p>
                </div>
              ))}
              {(data.openEnquiries || []).map((e: any) => (
                <div key={e.id} className="rounded-xl border border-dashed border-[#CFD6E0] bg-[#F4F6F9] p-2.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-[#1E3246]">
                    <MessageSquare className="h-3 w-3" /> {e.subject}
                  </div>
                  <p className="mt-0.5 text-[#5B626E]">{e.name} • {e.phone}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Recent Orders Table */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Orders</CardTitle>
            <Link href="/app/orders" className="text-xs font-semibold text-[#1E3246] hover:underline">
              All Orders &rarr;
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="table-wrapper" tabIndex={0} role="region" aria-label="Recent orders table">
              <table className="text-left text-sm">
                <thead className="bg-[#F4F6F9] text-xs uppercase text-[#5B626E]">
                  <tr>
                    <th className="px-5 py-3">Order #</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Items</th>
                    <th className="px-5 py-3">Due</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE3EC]">
                  {data.recentOrders.map((o: any) => (
                    <tr key={o.id} className="hover:bg-[#F4F6F9]/60">
                      <td className="px-5 py-3 font-mono-tech font-semibold text-[#1E3246]">
                        <Link href={`/app/orders/${o.id}`} className="hover:underline">
                          {o.orderNumber}
                        </Link>
                        {o.priority === "URGENT" && (
                          <span className="ml-2 rounded bg-[#FBECEF] px-1.5 py-0.5 text-[10px] font-bold text-[#A12335]">
                            URGENT
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <p className="font-medium">{o.customer.name}</p>
                        <p className="text-xs text-[#5B626E]">{o.customer.phone}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-[#5B626E]">{o.garmentCount || 1} garment(s)</td>
                      <td className="px-5 py-3">{formatDate(o.dueDate)}</td>
                      <td className="px-5 py-3">
                        <Badge tone={o.status === "READY" || o.status === "DELIVERED" ? "success" : "accent"}>
                          {o.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-right font-medium">{formatINR(o.totalAmount)}</td>
                      <td className="px-5 py-3 text-right font-semibold text-[#1E3246]">
                        {formatINR(o.ledger.balanceDue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Owner Live Audit Trail */}
        {user?.role === "OWNER" && (data.recentAuditLogs || []).length > 0 && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#1E3246]" />
                <CardTitle>Recent Owner Audit Trail</CardTitle>
              </div>
              <Link href="/app/settings" className="text-xs font-semibold text-[#1E3246] hover:underline">
                Full Audit Log &rarr;
              </Link>
            </CardHeader>
            <CardContent className="space-y-2">
              {data.recentAuditLogs.map((log: any) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#DCE3EC] py-2 text-xs">
                  <div>
                    <Badge tone="neutral">{log.action}</Badge>{" "}
                    <span className="font-medium text-[#111418]">{log.summary}</span>
                  </div>
                  <span className="font-mono-tech text-[#5B626E]">
                    {log.actorName} • {formatDate(log.createdAt)}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
