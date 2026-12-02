"use client";

import React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  IndianRupee,
  PlusCircle,
  Scissors,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { GARMENT_STAGES, STAGE_LABELS, tr, type GarmentStage } from "@/lib/i18n";
import { formatDate, formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function DashboardPage() {
  const { user, lang, notify } = useAuth();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => apiRequest<any>("/api/dashboard/summary"),
    enabled: !!user,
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
        <p className="text-sm text-[#5B626E]">Loading dashboard…</p>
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
                <p className="text-xs text-[#5B626E]">Active Assigned</p>
                <p className="mt-1 text-2xl font-bold">{data.counts.assignedActive}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#A12335]">{tr("delayed", lang)}</p>
                <p className="mt-1 text-2xl font-bold text-[#A12335]">{data.counts.delayed}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#145A3E]">Ready / Done</p>
                <p className="mt-1 text-2xl font-bold text-[#145A3E]">{data.counts.completed}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-[#5B626E]">Reworks</p>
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
                  : null; // Tailor advances up to READY
              const snap = JSON.parse(g.measurementSnapshotJson || "{}");

              return (
                <Card key={g.id} className={g.isDelayed ? "border-[#A12335]/60" : ""}>
                  <CardContent className="p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#1E3246]">{g.garmentCode}</span>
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

  // Owner & Manager Dashboard
  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">
              {tr("shop", lang)} — {tr("dashboard", lang)}
            </h1>
            <p className="text-sm text-[#5B626E]">
              Welcome back, {user?.name} ({user?.role})
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/app/orders/new">
              <Button variant="accent">
                <PlusCircle className="h-4 w-4" /> {tr("newOrder", lang)}
              </Button>
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#5B626E]">
                <span>{tr("todayCashUpi", lang)}</span>
                <IndianRupee className="h-4 w-4 text-[#1E3246]" />
              </div>
              <p className="mt-2 text-2xl font-bold">{formatINR(data.todayCollection.total)}</p>
              <p className="mt-1 text-xs text-[#5B626E]">
                Cash {formatINR(data.todayCollection.cash)} • UPI {formatINR(data.todayCollection.upi)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#5B626E]">
                <span>{tr("openOrders", lang)}</span>
                <ClipboardList className="h-4 w-4 text-[#1E3246]" />
              </div>
              <p className="mt-2 text-2xl font-bold">{data.counts.openOrders}</p>
              <p className="mt-1 text-xs text-[#145A3E]">
                {data.counts.readyForDelivery} garments ready for pickup
              </p>
            </CardContent>
          </Card>

          <Card className={data.counts.delayedGarments > 0 ? "border-[#A12335]/60 bg-[#FBECEF]/60" : ""}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#A12335]">
                <span>Delayed / Rework Alerts</span>
                <AlertTriangle className="h-4 w-4 text-[#A12335]" />
              </div>
              <p className="mt-2 text-2xl font-bold text-[#A12335]">{data.counts.delayedGarments}</p>
              <p className="mt-1 text-xs text-[#A12335]">
                {data.counts.issueGarments} flagged issue(s)
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between text-xs font-medium text-[#5B626E]">
                <span>{tr("pendingBalances", lang)}</span>
                <Calendar className="h-4 w-4 text-[#1E3246]" />
              </div>
              <p className="mt-2 text-2xl font-bold">{formatINR(data.counts.pendingBalanceTotal)}</p>
              <p className="mt-1 text-xs text-[#5B626E]">
                {data.counts.pendingAppointments} appointments • {data.counts.newEnquiries} enquiries
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Delayed Garments */}
          <Card className="lg:col-span-6">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Delayed Work Watchlist</CardTitle>
              <Link href="/app/production" className="text-xs font-semibold text-[#1E3246] hover:underline">
                View Board →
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
                    className="flex items-center justify-between rounded-xl border border-[#A12335]/35 bg-[#FBECEF]/60 p-3 hover:bg-[#FBECEF]"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#111418]">{g.title}</p>
                      <p className="text-xs text-[#5B626E]">
                        {g.orderNumber} • {g.customerName} • Tailor: {g.assignedTailorName}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge tone="danger">Due {formatDate(g.dueDate)}</Badge>
                    </div>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          {/* Tailor Workload */}
          <Card className="lg:col-span-6">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Tailor Workload</CardTitle>
              <Link href="/app/staff" className="text-xs font-semibold text-[#1E3246] hover:underline">
                Manage Staff →
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.tailorWorkload.map((t: any) => (
                <div key={t.id} className="flex items-center justify-between rounded-xl border border-[#CFD6E0] p-3">
                  <div>
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="text-xs text-[#5B626E]">{t.specialty}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="info">{t.activeCount} active</Badge>
                    {t.delayedCount > 0 && <Badge tone="danger">{t.delayedCount} late</Badge>}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Recent Orders */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Orders</CardTitle>
            <Link href="/app/orders" className="text-xs font-semibold text-[#1E3246] hover:underline">
              All Orders →
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            <div className="table-wrapper" tabIndex={0} role="region" aria-label="Recent orders table">
              <table className="text-left text-sm">
                <thead className="bg-[#F4F6F9] text-xs uppercase text-[#5B626E]">
                  <tr>
                    <th className="px-5 py-3">Order #</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Due</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE3EC]">
                  {data.recentOrders.map((o: any) => (
                    <tr key={o.id} className="hover:bg-[#F4F6F9]/60">
                      <td className="px-5 py-3 font-semibold text-[#1E3246]">
                        <Link href={`/app/orders/${o.id}`} className="hover:underline">
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td className="px-5 py-3">
                        <p className="font-medium">{o.customer.name}</p>
                        <p className="text-xs text-[#5B626E]">{o.customer.phone}</p>
                      </td>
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
      </div>
    </AppShell>
  );
}
