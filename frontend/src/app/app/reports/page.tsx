"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FashionVillaLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { formatDate, formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ReportsPage() {
  const { user, permissions, lang, notify } = useAuth();
  const reportsBlocked = user?.role === "MANAGER" && !permissions.managerCanViewReports;

  const { data, isLoading } = useQuery({
    queryKey: ["reports-overview"],
    queryFn: () => apiRequest<any>("/api/reports/overview"),
    enabled: !reportsBlocked,
  });

  const downloadFile = async (kind: "xlsx" | "csv") => {
    try {
      const res = await apiRequest<Blob | string>(`/api/reports/export/orders.${kind}`);
      const blob = typeof res === "string" ? new Blob([res], { type: "text/csv" }) : res;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `stitchvilla-orders.${kind}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      notify(err.message, "error");
    }
  };

  if (reportsBlocked) {
    return (
      <AppShell>
        <Card>
          <CardContent className="p-8 text-center space-y-2">
            <h1 className="font-display text-xl font-bold">Reports Restricted</h1>
            <p className="text-sm text-[#5B626E]">
              The shop owner has restricted Reports &amp; Exports access to Owner accounts only.
            </p>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  if (isLoading || !data) {
    return (
      <AppShell>
        <FashionVillaLoader label="Loading reports…" />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">{tr("reports", lang)}</h1>
            <p className="text-sm text-[#5B626E]">
              Revenue, expenses, profit estimate, popular garments & openpyxl Excel / CSV exports
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => downloadFile("csv")}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
            <Button variant="accent" onClick={() => downloadFile("xlsx")}>
              <Download className="h-4 w-4" /> Export Excel (.xlsx)
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="p-5">
              <p className="text-xs text-[#5B626E]">Daily / Weekly Revenue</p>
              <p className="mt-1 text-xl font-bold">
                {formatINR(data.revenue.daily)} / {formatINR(data.revenue.weekly)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs text-[#5B626E]">Monthly Revenue</p>
              <p className="mt-1 text-2xl font-bold text-[#145A3E]">{formatINR(data.revenue.monthly)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs text-[#5B626E]">Monthly Expenses</p>
              <p className="mt-1 text-2xl font-bold text-[#A12335]">{formatINR(data.expenses.monthly)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-xs text-[#5B626E]">Monthly Profit Estimate</p>
              <p className="mt-1 text-2xl font-bold text-[#1E3246]">{formatINR(data.profitEstimate.monthly)}</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Popular Garments</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {data.popularGarments.map((g: any) => (
                <div key={g.garmentType} className="flex items-center justify-between rounded-lg border border-[#CFD6E0] px-4 py-2.5 text-sm">
                  <span className="font-semibold">{g.garmentType}</span>
                  <span>{g.count} stitched • <strong>{formatINR(g.revenue)}</strong></span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Tailor Performance & Rework</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {data.tailorPerformance.map((t: any) => (
                <div key={t.id} className="flex items-center justify-between rounded-lg border border-[#CFD6E0] px-4 py-2.5 text-sm">
                  <div>
                    <p className="font-semibold">{t.name}</p>
                    <p className="text-xs text-[#5B626E]">
                      {t.completed}/{t.totalAssigned} done • {t.delayed} delayed • {t.reworks} reworks
                    </p>
                  </div>
                  <span className="font-bold text-[#145A3E]">{formatINR(t.pieceEarnings)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader><CardTitle>Pending Customer Balances</CardTitle></CardHeader>
          <CardContent className="p-0">
            <div className="table-wrapper" tabIndex={0} role="region" aria-label="Pending balances">
              <table className="text-left text-sm">
                <thead className="bg-[#F4F6F9] text-xs uppercase text-[#5B626E]">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Due</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-right">Paid</th>
                    <th className="px-5 py-3 text-right">Balance Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE3EC]">
                  {data.pendingBalances.map((p: any) => (
                    <tr key={p.orderId}>
                      <td className="px-5 py-3 font-semibold text-[#1E3246]">
                        <Link href={`/app/orders/${p.orderId}`} className="hover:underline">
                          {p.orderNumber}
                        </Link>
                      </td>
                      <td className="px-5 py-3">{p.customerName} ({p.customerPhone})</td>
                      <td className="px-5 py-3">{formatDate(p.dueDate)}</td>
                      <td className="px-5 py-3 text-right">{formatINR(p.totalAmount)}</td>
                      <td className="px-5 py-3 text-right text-[#145A3E]">{formatINR(p.netPaid)}</td>
                      <td className="px-5 py-3 text-right font-bold text-[#1E3246]">{formatINR(p.balanceDue)}</td>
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
