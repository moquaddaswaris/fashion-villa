"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { PlusCircle, Search } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FashionVillaLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { formatDate, formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";

export default function OrdersPage() {
  const { lang } = useAuth();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const initialQ = sp.get("q");
    if (initialQ) setQ(initialQ);
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ["orders", q, status],
    queryFn: () =>
      apiRequest<{ orders: any[] }>(
        `/api/orders?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}`
      ),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">{tr("orders", lang)}</h1>
            <p className="text-sm text-[#5B626E]">Track FV-YYYY-NNNN orders, garments & balances</p>
          </div>
          <Link href="/app/orders/new">
            <Button variant="accent">
              <PlusCircle className="h-4 w-4" /> {tr("newOrder", lang)}
            </Button>
          </Link>
        </div>

        <search className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#7E8794]" />
            <Input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search FV-2026-0001, customer name, or phone"
              className="pl-9"
            />
          </div>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-48">
            <option value="">All Statuses</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="READY">Ready</option>
            <option value="DELIVERED">Delivered</option>
          </Select>
        </search>

        <Card>
          <CardContent className="p-0">
            <div className="table-wrapper" tabIndex={0} role="region" aria-label="Orders list">
              <table className="text-left text-sm">
                <thead className="bg-[#F4F6F9] text-xs uppercase text-[#5B626E]">
                  <tr>
                    <th className="px-5 py-3">Order #</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Garments</th>
                    <th className="px-5 py-3">Due Date</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE3EC]">
                  {isLoading ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-4 text-center">
                        <FashionVillaLoader compact label="Loading orders…" />
                      </td>
                    </tr>
                  ) : (
                    (data?.orders || []).map((o) => (
                      <tr key={o.id} className="hover:bg-[#F4F6F9]/60">
                        <td className="px-5 py-3 font-semibold text-[#1E3246]">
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
                        <td className="px-5 py-3 text-xs text-[#353C47]">
                          {o.garments.length} item(s) • {o.fabricCount} fabric record(s)
                        </td>
                        <td className="px-5 py-3">{formatDate(o.dueDate)}</td>
                        <td className="px-5 py-3">
                          <Badge tone={o.status === "READY" || o.status === "DELIVERED" ? "success" : "accent"}>
                            {o.status}
                          </Badge>
                        </td>
                        <td className="px-5 py-3 text-right font-medium">{formatINR(o.totalAmount)}</td>
                        <td className="px-5 py-3 text-right font-semibold text-[#1E3246]">
                          {o.ledger ? formatINR(o.ledger.balanceDue) : "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
