"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  IndianRupee,
  PlusCircle,
  Search,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { WireframePageLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { GARMENT_STAGES, STAGE_LABELS, getStageActionLabel, tr, type GarmentStage } from "@/lib/i18n";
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
  const [stage, setStage] = useState("");
  const [due, setDue] = useState("");
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [urlSynced, setUrlSynced] = useState(false);

  // Quick inline payment modal state
  const [payOrder, setPayOrder] = useState<any>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"UPI" | "CASH" | "CARD">("CASH");

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const initialQ = sp.get("q");
    const initialStage = sp.get("stage");
    const initialDue = sp.get("due");
    if (initialQ) setQ(initialQ);
    if (initialStage) setStage(initialStage);
    if (initialDue) setDue(initialDue.toUpperCase());
    setUrlSynced(true);
  }, []);

  const canManageAssignments = user?.role === "OWNER" || user?.role === "MANAGER";

  const { data: tailorsRes } = useQuery({
    queryKey: ["staff-tailors"],
    queryFn: () => apiRequest<{ tailors: Array<{ id: string; name: string; specialty?: string | null }> }>("/api/staff/tailors"),
    enabled: canManageAssignments,
  });
  const tailors = tailorsRes?.tailors || [];

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["orders", user?.id, q, status, stage, due, unassignedOnly, page],
    queryFn: () =>
      apiRequest<{ orders: any[]; total: number; page: number; totalPages: number }>(
        `/api/orders?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}&stage=${encodeURIComponent(stage)}&due=${encodeURIComponent(due)}&unassigned=${unassignedOnly}&page=${page}&pageSize=20`
      ),
    enabled: Boolean(user) && urlSynced,
  });

  const assignMutation = useMutation({
    mutationFn: ({ garmentId, assignedTailorId }: { garmentId: string; assignedTailorId: string }) =>
      apiRequest(`/api/garments/${garmentId}/assign`, {
        method: "PATCH",
        body: JSON.stringify({ assignedTailorId: assignedTailorId || null }),
      }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["orders"] }),
        qc.invalidateQueries({ queryKey: ["dashboard-summary"] }),
      ]);
      notify("Tailor updated");
    },
    onError: (err: Error) => notify(err.message, "error"),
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

  const customerGroups = React.useMemo(() => {
    const map = new Map<
      string,
      { customer: any; orders: any[]; totalGarments: number; totalDue: number }
    >();
    for (const o of orders) {
      const cid = o.customer?.id || o.id;
      const existing = map.get(cid);
      const garmentCount = (o.garments || []).length;
      const bal = o.ledger?.balanceDue ?? 0;
      if (existing) {
        existing.orders.push(o);
        existing.totalGarments += garmentCount;
        existing.totalDue += bal;
      } else {
        map.set(cid, {
          customer: o.customer,
          orders: [o],
          totalGarments: garmentCount,
          totalDue: bal,
        });
      }
    }
    return Array.from(map.values());
  }, [orders]);

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">{tr("orders", lang)}</h1>
            <p className="text-sm text-[#5B626E]">
              Customer-wise view • Quick stage buttons, payments &amp; slips right here
            </p>
          </div>
          <Link href="/app/orders/new">
            <Button variant="accent">
              <PlusCircle className="h-4 w-4" /> {tr("newOrder", lang)}
            </Button>
          </Link>
        </div>

        <search className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-md">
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
            value={stage}
            onChange={(e) => {
              setStage(e.target.value);
              setPage(1);
            }}
            className="w-40"
          >
            <option value="">All Stages</option>
            {GARMENT_STAGES.map((st) => (
              <option key={st} value={st}>
                {STAGE_LABELS[st][lang === "HI" ? "hi" : "en"]}
              </option>
            ))}
          </Select>
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="w-36"
          >
            <option value="">All Statuses</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="READY">Ready</option>
            <option value="DELIVERED">Delivered</option>
          </Select>
          <button
            type="button"
            onClick={() => {
              setDue((d) => (d === "TODAY" ? "" : "TODAY"));
              setPage(1);
            }}
            className={`h-10 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
              due === "TODAY"
                ? "border-[#1E3246] bg-[#1E3246] text-white"
                : "border-[#CFD6E0] bg-white text-[#111418] hover:border-[#1E3246]"
            }`}
          >
            Due Today
          </button>
          <button
            type="button"
            onClick={() => {
              setDue((d) => (d === "DELAYED" ? "" : "DELAYED"));
              setPage(1);
            }}
            className={`h-10 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
              due === "DELAYED"
                ? "border-[#A12335] bg-[#A12335] text-white"
                : "border-[#CFD6E0] bg-white text-[#A12335] hover:border-[#A12335]"
            }`}
          >
            Late Only
          </button>
          {canManageAssignments && (
            <button
              type="button"
              onClick={() => {
                setUnassignedOnly((u) => !u);
                setPage(1);
              }}
              className={`h-10 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                unassignedOnly
                  ? "border-[#8A691B] bg-[#8A691B] text-white"
                  : "border-[#CFD6E0] bg-white text-[#8A691B] hover:border-[#8A691B]"
              }`}
            >
              Unassigned
            </button>
          )}
          <span className="text-xs font-medium text-[#5B626E] xl:ml-auto">
            {customerGroups.length} customer(s) • {total} total order(s)
          </span>
        </search>

        {isLoading ? (
          <WireframePageLoader cards={4} compact />
        ) : isError ? (
          <Card>
            <CardContent className="py-10 text-center space-y-3">
              <p className="text-sm font-medium text-[#A12335]">
                {(error as Error)?.message || "Could not load orders."}
              </p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : customerGroups.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-[#5B626E]">
              No matching orders found.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {customerGroups.map((group) => (
              <Card
                key={group.customer.id}
                className="overflow-hidden border-[#C7D2E0] shadow-sm hover:border-[#1E3246]/60 transition-colors"
              >
                {/* Highlighted Customer Header */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#1E3246] px-4 py-3 sm:px-5 text-white">
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    <span className="inline-block rounded-lg bg-[#F2CC38] px-3 py-1 font-display text-base sm:text-lg font-bold text-[#111418] shadow-xs">
                      {group.customer.name}
                    </span>
                    <span className="text-xs sm:text-sm font-medium text-[#D6E0EC]">
                      {group.customer.phone}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="inline-flex h-7 items-center rounded-full bg-white/15 px-3 text-xs font-semibold text-white">
                      {group.totalGarments} {group.totalGarments === 1 ? "Cloth" : "Clothes"}
                    </span>
                    {group.orders.length > 1 && (
                      <span className="inline-flex h-7 items-center rounded-full bg-white/15 px-3 text-xs font-semibold text-white">
                        {group.orders.length} Orders
                      </span>
                    )}
                    {user?.role !== "TAILOR" && user?.role !== "CUTTING_MASTER" && group.totalDue > 0 && (
                      <span className="inline-flex h-7 items-center rounded-full bg-[#A12335] px-3 text-xs font-bold text-white">
                        Total Due {formatINR(group.totalDue)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Orders & Garments grouped under this Customer */}
                <CardContent className="divide-y divide-[#E2E8F0] p-0">
                  {group.orders.map((o) => {
                    const balance = o.ledger?.balanceDue ?? 0;
                    return (
                      <div key={o.id} className="p-4 sm:p-5 space-y-3">
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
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

                          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
                            {user?.role !== "TAILOR" && user?.role !== "CUTTING_MASTER" && (
                              <div className="sm:text-right sm:mr-2">
                                <span className="text-xs text-[#5B626E]">Total {formatINR(o.totalAmount)}</span>
                                <span className="mx-1.5 text-[#CBD5E1] sm:hidden">&bull;</span>
                                <span className={`block sm:block text-sm font-bold ${balance > 0 ? "text-[#A12335]" : "text-[#145A3E]"}`}>
                                  {balance > 0 ? `Due ${formatINR(balance)}` : "Paid"}
                                </span>
                              </div>
                            )}
                            <div className="flex items-center gap-1.5">
                              {user?.role !== "TAILOR" && user?.role !== "CUTTING_MASTER" && balance > 0 && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 px-3"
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
                                className="h-8 px-3"
                                onClick={() => downloadSlip(o.id, o.orderNumber)}
                                title="Download PDF slip"
                              >
                                <Download className="h-3.5 w-3.5" /> Slip
                              </Button>
                              <Link href={`/app/orders/${o.id}`}>
                                <Button size="sm" variant="default" className="h-8 px-3">
                                  Details <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                              </Link>
                            </div>
                          </div>
                        </div>

                        {/* Clothes rows aligned in consistent columns (full-width stacked on phone, 3-col grid on md+) */}
                        <div className="space-y-2">
                          {(o.garments || []).map((g: any) => {
                            const idx = GARMENT_STAGES.indexOf(g.stage);
                            const maxNext =
                              user?.role === "TAILOR" || user?.role === "CUTTING_MASTER"
                                ? GARMENT_STAGES.length - 2
                                : GARMENT_STAGES.length - 1;
                            const nextStage = idx >= 0 && idx < maxNext ? GARMENT_STAGES[idx + 1] : null;
                            const isFinalDeliveryStep = nextStage === "DELIVERED";
                            const isUpdatingThis =
                              stageMutation.isPending && stageMutation.variables?.garmentId === g.id;

                            return (
                              <div
                                key={g.id}
                                className={`grid grid-cols-1 gap-2.5 rounded-xl border border-[#DCE3EC] bg-[#F8FAFC] p-3 ${
                                  canManageAssignments
                                    ? "md:grid-cols-[minmax(0,1fr)_188px_162px] md:items-center md:gap-3"
                                    : "md:grid-cols-[minmax(0,1fr)_162px] md:items-center md:gap-3"
                                }`}
                              >
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center justify-between gap-2 md:justify-start">
                                    <p className="break-words whitespace-normal text-sm font-semibold leading-snug text-[#111418]">
                                      {g.title}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                      <Badge tone={g.stage === "READY" || g.stage === "DELIVERED" ? "success" : "info"}>
                                        {STAGE_LABELS[g.stage as GarmentStage]?.[lang === "HI" ? "hi" : "en"] || g.stage}
                                      </Badge>
                                      {g.isDelayed && (
                                        <Badge tone="danger">
                                          <AlertTriangle className="h-3 w-3" /> {tr("delayed", lang)}
                                        </Badge>
                                      )}
                                    </div>
                                  </div>
                                  {!canManageAssignments && g.assignedTailor?.name && (
                                    <p className="text-[11px] text-[#5B626E]">
                                      Tailor: {g.assignedTailor.name}
                                    </p>
                                  )}
                                </div>

                                <div className={`grid gap-2 md:contents ${canManageAssignments ? "grid-cols-2" : "grid-cols-1"}`}>
                                  {canManageAssignments && (
                                    <div className="min-w-0">
                                      <select
                                        aria-label={`Assign tailor for ${g.title}`}
                                        value={g.assignedTailor?.id || ""}
                                        disabled={assignMutation.isPending && assignMutation.variables?.garmentId === g.id}
                                        onChange={(e) =>
                                          assignMutation.mutate({
                                            garmentId: g.id,
                                            assignedTailorId: e.target.value,
                                          })
                                        }
                                        className={`h-9 w-full rounded-full border px-3 text-xs font-semibold outline-none transition-colors cursor-pointer ${
                                          !g.assignedTailor?.id
                                            ? "border-amber-400 bg-amber-50 text-amber-900"
                                            : "border-[#CFD6E0] bg-white text-[#111418] hover:border-[#1E3246]"
                                        }`}
                                      >
                                        <option value="">Tailor: Unassigned</option>
                                        {tailors.map((t) => (
                                          <option key={t.id} value={t.id}>
                                            Tailor: {t.name}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  )}

                                  <div className="min-w-0">
                                    {nextStage ? (
                                      <button
                                        type="button"
                                        disabled={stageMutation.isPending}
                                        aria-busy={isUpdatingThis || undefined}
                                        data-fv-loading={isUpdatingThis ? "true" : undefined}
                                        data-fv-spinner={isUpdatingThis ? "react" : undefined}
                                        onClick={() => stageMutation.mutate({ garmentId: g.id, toStage: nextStage })}
                                        className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full px-3 text-xs font-bold text-white shadow-sm disabled:opacity-60 cursor-pointer active:scale-[0.97] transition-all ${
                                          isFinalDeliveryStep
                                            ? "bg-[#145A3E] hover:bg-[#0F4931]"
                                            : "bg-[#A12335] hover:bg-[#881C2C]"
                                        }`}
                                      >
                                        {isUpdatingThis && <progress aria-hidden="true" className="fv-btn-spinner" />}
                                        <span className="truncate">
                                          {isUpdatingThis
                                            ? "Updating…"
                                            : getStageActionLabel(nextStage, user?.role, lang)}
                                        </span>
                                        {!isUpdatingThis && <ArrowRight className="h-3.5 w-3.5 shrink-0" />}
                                      </button>
                                    ) : (
                                      <div className="flex h-9 w-full items-center justify-center rounded-full border border-[#145A3E]/25 bg-[#145A3E]/10 px-3 text-xs font-semibold text-[#145A3E]">
                                        Completed
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            ))}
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
