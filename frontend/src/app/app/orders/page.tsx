"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  IndianRupee,
  PlusCircle,
  Search,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FashionVillaLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { GARMENT_STAGES, STAGE_LABELS, tr, type GarmentStage } from "@/lib/i18n";
import { formatDate, formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/dialog";

export default function OrdersPage() {
  const { user, lang, notify } = useAuth();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  // Quick inline payment modal state
  const [payOrder, setPayOrder] = useState<any>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"UPI" | "CASH" | "CARD">("CASH");

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const initialQ = sp.get("q");
    if (initialQ) setQ(initialQ);
  }, []);

  const { data, isLoading } = useQuery({
    queryKey: ["orders", q, status, page],
    queryFn: () =>
      apiRequest<{ orders: any[]; total: number; page: number; totalPages: number }>(
        `/api/orders?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}&page=${page}&pageSize=20`
      ),
  });

  const stageMutation = useMutation({
    mutationFn: ({ garmentId, toStage }: { garmentId: string; toStage: string }) =>
      apiRequest(`/api/garments/${garmentId}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ toStage }),
      }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["orders"] }),
        qc.invalidateQueries({ queryKey: ["dashboard-summary"] }),
      ]);
      notify("Stage updated");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  const payMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          orderId: payOrder.id,
          entryType: Number(payAmount) >= (payOrder.ledger?.balanceDue || 0) ? "FINAL" : "PART",
          method: payMethod,
          amount: Number(payAmount),
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["orders"] });
      qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
      setPayOrder(null);
      setPayAmount("");
      notify("Payment recorded");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  const downloadSlip = async (orderId: string, orderNumber: string) => {
    try {
      const blob = await apiRequest<Blob>(`/api/orders/${orderId}/slip.pdf`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${orderNumber}-slip.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      notify(err.message, "error");
    }
  };

  const orders = data?.orders || [];
  const total = data?.total ?? orders.length;
  const totalPages = data?.totalPages ?? 1;

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">{tr("orders", lang)}</h1>
            <p className="text-sm text-[#5B626E]">
              Quick stage updates, payments &amp; slips right here — click <strong>Details</strong> for extra edits
            </p>
          </div>
          <Link href="/app/orders/new">
            <Button variant="accent">
              <PlusCircle className="h-4 w-4" /> {tr("newOrder", lang)}
            </Button>
          </Link>
        </div>

        <search className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#7E8794]" />
            <Input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search 26FV0001, customer name, or phone"
              className="pl-9"
            />
          </div>
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="sm:w-44"
          >
            <option value="">All Statuses</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="READY">Ready</option>
            <option value="DELIVERED">Delivered</option>
          </Select>
          <span className="text-xs font-medium text-[#5B626E] sm:ml-auto">
            {total} total order(s)
          </span>
        </search>

        {isLoading ? (
          <FashionVillaLoader label="Loading orders…" />
        ) : orders.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-[#5B626E]">
              No matching orders found.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {orders.map((o) => {
              const balance = o.ledger?.balanceDue ?? 0;
              return (
                <Card key={o.id} className="hover:border-[#35506B]/60 transition-colors">
                  <CardContent className="p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/app/orders/${o.id}`}
                            className="font-mono-tech text-base font-bold text-[#1E3246] hover:underline"
                          >
                            {o.orderNumber}
                          </Link>
                          <Badge tone={o.status === "READY" || o.status === "DELIVERED" ? "success" : "accent"}>
                            {o.status}
                          </Badge>
                          <span className="text-xs text-[#5B626E]">Due {formatDate(o.dueDate)}</span>
                        </div>
                        <p className="text-sm font-semibold text-[#111418]">
                          {o.customer.name}{" "}
                          <span className="font-normal text-xs text-[#5B626E]">({o.customer.phone})</span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {user?.role !== "TAILOR" && (
                          <div className="text-right mr-2">
                            <p className="text-xs text-[#5B626E]">
                              Total {formatINR(o.totalAmount)}
                            </p>
                            <p className={`text-sm font-bold ${balance > 0 ? "text-[#A12335]" : "text-[#145A3E]"}`}>
                              {balance > 0 ? `Due ${formatINR(balance)}` : "Paid"}
                            </p>
                          </div>
                        )}
                        {user?.role !== "TAILOR" && balance > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPayOrder(o);
                              setPayAmount(String(balance));
                            }}
                          >
                            <IndianRupee className="h-3.5 w-3.5" /> Pay
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => downloadSlip(o.id, o.orderNumber)}
                          title="Download PDF slip"
                        >
                          <Download className="h-3.5 w-3.5" /> Slip
                        </Button>
                        <Link href={`/app/orders/${o.id}`}>
                          <Button size="sm" variant="accent">
                            Details <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                      </div>
                    </div>

                    {/* Inline quick stage updates per garment */}
                    <div className="flex flex-wrap gap-2 border-t border-dashed border-[#DCE3EC] pt-3">
                      {(o.garments || []).map((g: any) => {
                        const idx = GARMENT_STAGES.indexOf(g.stage);
                        const maxNext =
                          user?.role === "TAILOR" ? GARMENT_STAGES.length - 2 : GARMENT_STAGES.length - 1;
                        const nextStage = idx >= 0 && idx < maxNext ? GARMENT_STAGES[idx + 1] : null;
                        return (
                          <div
                            key={g.id}
                            className="flex flex-wrap items-center gap-2 rounded-xl border border-[#DCE3EC] bg-[#F4F6F9]/60 px-3 py-1.5 text-xs"
                          >
                            <span className="font-medium text-[#111418]">{g.title}</span>
                            <Badge tone={g.stage === "READY" || g.stage === "DELIVERED" ? "success" : "info"}>
                              {STAGE_LABELS[g.stage as GarmentStage]?.[lang === "HI" ? "hi" : "en"] || g.stage}
                            </Badge>
                            {nextStage && (() => {
                              const isUpdatingThis =
                                stageMutation.isPending && stageMutation.variables?.garmentId === g.id;
                              return (
                                <button
                                  type="button"
                                  disabled={stageMutation.isPending}
                                  aria-busy={isUpdatingThis || undefined}
                                  data-fv-loading={isUpdatingThis ? "true" : undefined}
                                  data-fv-spinner={isUpdatingThis ? "react" : undefined}
                                  onClick={() => stageMutation.mutate({ garmentId: g.id, toStage: nextStage })}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-[#111418] px-2.5 py-0.5 text-[11px] font-medium text-white hover:bg-[#1E3246] disabled:opacity-60 cursor-pointer active:scale-[0.97] transition-all"
                                >
                                  {isUpdatingThis && <progress aria-hidden="true" className="fv-btn-spinner" />}
                                  <span>
                                    {isUpdatingThis
                                      ? "Updating…"
                                      : `Next: ${STAGE_LABELS[nextStage][lang === "HI" ? "hi" : "en"]}`}
                                  </span>
                                  {!isUpdatingThis && <ArrowRight className="h-3 w-3" />}
                                </button>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-[#5B626E]">
              Page {page} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Quick Inline Payment Modal */}
      <ModalDialog
        open={!!payOrder}
        onClose={() => setPayOrder(null)}
        title={`Collect Payment — ${payOrder?.orderNumber || ""}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            payMutation.mutate();
          }}
          className="space-y-4"
        >
          <p className="text-sm text-[#5B626E]">
            Customer: <strong className="text-[#111418]">{payOrder?.customer?.name}</strong> • Remaining:{" "}
            <strong className="text-[#A12335]">{formatINR(payOrder?.ledger?.balanceDue || 0)}</strong>
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Amount (₹) *</label>
              <Input
                type="number"
                step="0.01"
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Method</label>
              <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value as any)}>
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setPayOrder(null)}>Cancel</Button>
            <Button type="submit" variant="accent" loading={payMutation.isPending} loadingText="Saving…">
              Record Payment
            </Button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
