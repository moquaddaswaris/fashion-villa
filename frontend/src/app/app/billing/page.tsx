"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { formatDate, formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/dialog";

export default function BillingPage() {
  const { lang, notify } = useAuth();
  const qc = useQueryClient();
  const [openExp, setOpenExp] = useState(false);
  const [cat, setCat] = useState("THREAD_TRIMS");
  const [desc, setDesc] = useState("");
  const [amt, setAmt] = useState("");
  const [method, setMethod] = useState("CASH");

  const { data: payRes } = useQuery({
    queryKey: ["payments-ledger"],
    queryFn: () => apiRequest<any>("/api/payments"),
  });

  const { data: expRes } = useQuery({
    queryKey: ["expenses-list"],
    queryFn: () => apiRequest<{ expenses: any[] }>("/api/expenses"),
  });

  const addExpense = useMutation({
    mutationFn: () =>
      apiRequest("/api/expenses", {
        method: "POST",
        body: JSON.stringify({ category: cat, description: desc, amount: Number(amt), method }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses-list"] });
      setOpenExp(false);
      setDesc("");
      setAmt("");
      notify("Expense recorded");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  const today = payRes?.todaySummary || { cash: 0, upi: 0, other: 0, refunds: 0, netTotal: 0 };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">{tr("billing", lang)}</h1>
            <p className="text-sm text-[#5B626E]">
              Daily Cash vs UPI summary • Append-only payment ledger • Shop expenses
            </p>
          </div>
          <Button variant="outline" onClick={() => setOpenExp(true)}>
            <Plus className="h-4 w-4" /> Record Expense
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-[#5B626E]">Today Net Collection</p>
              <p className="mt-1 text-2xl font-bold">{formatINR(today.netTotal)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-[#5B626E]">Today Cash</p>
              <p className="mt-1 text-2xl font-bold text-[#145A3E]">{formatINR(today.cash)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-[#5B626E]">Today UPI</p>
              <p className="mt-1 text-2xl font-bold text-sky-700">{formatINR(today.upi)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-[#5B626E]">Today Refunds</p>
              <p className="mt-1 text-2xl font-bold text-[#A12335]">{formatINR(today.refunds)}</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-7">
            <CardHeader><CardTitle>Immutable Payment & Refund Ledger</CardTitle></CardHeader>
            <CardContent className="p-0">
              <div className="table-wrapper" tabIndex={0} role="region" aria-label="Payment ledger">
                <table className="text-left text-sm">
                  <thead className="bg-[#F4F6F9] text-xs uppercase text-[#5B626E]">
                    <tr>
                      <th className="px-4 py-3">Receipt</th>
                      <th className="px-4 py-3">Order & Client</th>
                      <th className="px-4 py-3">Type / Mode</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE3EC]">
                    {(payRes?.entries || []).map((e: any) => (
                      <tr key={e.id}>
                        <td className="px-4 py-3 font-medium">
                          {e.receiptNumber}
                          <p className="text-xs text-[#5B626E]">{formatDate(e.createdAt)}</p>
                        </td>
                        <td className="px-4 py-3">
                          <Link href={`/app/orders/${e.orderId}`} className="font-semibold text-[#1E3246] hover:underline">
                            {e.orderNumber}
                          </Link>
                          <p className="text-xs text-[#5B626E]">{e.customerName}</p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge tone={e.entryType === "REFUND" ? "danger" : "info"}>
                            {e.entryType} • {e.method}
                          </Badge>
                        </td>
                        <td className={`px-4 py-3 text-right font-bold ${e.entryType === "REFUND" ? "text-[#A12335]" : "text-[#145A3E]"}`}>
                          {e.entryType === "REFUND" ? "-" : "+"}
                          {formatINR(e.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader><CardTitle>Shop Expenses</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {(expRes?.expenses || []).map((ex) => (
                <div key={ex.id} className="flex items-center justify-between rounded-xl border border-[#CFD6E0] p-3 text-sm">
                  <div>
                    <p className="font-semibold">{ex.description}</p>
                    <p className="text-xs text-[#5B626E]">
                      {ex.category} • {ex.method} • {formatDate(ex.expenseDate)}
                    </p>
                  </div>
                  <span className="font-bold text-[#A12335]">-{formatINR(ex.amount)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <ModalDialog open={openExp} onClose={() => setOpenExp(false)} title="Record Shop Expense">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addExpense.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <Select value={cat} onChange={(e) => setCat(e.target.value)}>
                <option value="THREAD_TRIMS">Thread & Trims</option>
                <option value="ELECTRICITY">Electricity / Power</option>
                <option value="RENT">Shop Rent</option>
                <option value="SALARY_PAYOUT">Salary Payout</option>
                <option value="MAINTENANCE">Machine Maintenance</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Method</label>
              <Select value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </Select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Description *</label>
            <Input value={desc} onChange={(e) => setDesc(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Amount (₹) *</label>
            <Input type="number" min={1} value={amt} onChange={(e) => setAmt(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpenExp(false)}>Cancel</Button>
            <Button type="submit" variant="accent">Save Expense</Button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
