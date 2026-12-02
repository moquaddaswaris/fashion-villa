"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Download, IndianRupee, Printer, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FashionVillaEmblem } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { GARMENT_STAGES, STAGE_LABELS, type GarmentStage } from "@/lib/i18n";
import { formatDate, formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/dialog";

export default function OrderDetailPage() {
  const params = useParams<{ id: string }>();
  const { user, lang, notify } = useAuth();
  const qc = useQueryClient();

  const [payOpen, setPayOpen] = useState(false);
  const [entryType, setEntryType] = useState<"PART" | "FINAL" | "REFUND">("FINAL");
  const [method, setMethod] = useState<"UPI" | "CASH" | "CARD">("UPI");
  const [amount, setAmount] = useState("");
  const [refNo, setRefNo] = useState("");
  const [payNotes, setPayNotes] = useState("");

  const [reworkTarget, setReworkTarget] = useState<{ id: string; toStage: string } | null>(null);
  const [reworkReason, setReworkReason] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["order", params.id],
    queryFn: () => apiRequest<any>(`/api/orders/${params.id}`),
  });

  const stageMutation = useMutation({
    mutationFn: ({ id, toStage, reason }: { id: string; toStage: string; reason?: string }) =>
      apiRequest(`/api/garments/${id}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ toStage, reworkReason: reason || null }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["order", params.id] });
      setReworkTarget(null);
      setReworkReason("");
      notify("Garment stage updated");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  const payMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          orderId: params.id,
          entryType,
          method,
          amount: Number(amount),
          referenceNo: refNo || null,
          notes: payNotes || null,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["order", params.id] });
      setPayOpen(false);
      setAmount("");
      setRefNo("");
      setPayNotes("");
      notify("Ledger entry recorded");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  const downloadPdf = async () => {
    try {
      const blob = await apiRequest<Blob>(`/api/orders/${params.id}/slip.pdf`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${data.order.orderNumber}-slip.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      notify(err.message, "error");
    }
  };

  if (isLoading || !data) {
    return (
      <AppShell>
        <p className="text-sm text-[#5B626E]">Loading order details…</p>
      </AppShell>
    );
  }

  const { order, qrDataUrl, trackUrl, shop } = data;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/app/orders" className="inline-flex items-center gap-1.5 text-xs text-[#5B626E] hover:text-[#111418]">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Orders
            </Link>
            <h1 className="font-display mt-1 text-3xl font-bold">{order.orderNumber}</h1>
            <p className="text-sm text-[#5B626E]">
              {order.customer.name} ({order.customer.phone}) • Due {formatDate(order.dueDate)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" /> Print Slip
            </Button>
            {user?.role !== "TAILOR" && (
              <>
                <Button variant="outline" onClick={downloadPdf}>
                  <Download className="h-4 w-4" /> PDF Invoice
                </Button>
                <Button
                  variant="accent"
                  onClick={() => {
                    setAmount(String(order.ledger?.balanceDue || ""));
                    setPayOpen(true);
                  }}
                >
                  <IndianRupee className="h-4 w-4" /> Record Payment
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Printable Order Slip Header + QR */}
        <Card className="overflow-hidden">
          <CardContent className="flex flex-wrap items-center justify-between gap-6 bg-[#111418] p-6 text-[#F4F6F9]">
            <div className="flex items-start gap-4">
              <FashionVillaEmblem light className="h-11 w-auto shrink-0" />
              <div className="space-y-1">
                <p className="font-mono-tech text-xs uppercase tracking-widest text-[#9EB2C7]">
                  {shop?.shopName || "Fashion Villa"} • {shop?.brandName || "StitchVilla"}
                </p>
                <h2 className="font-display text-2xl font-bold">{order.orderNumber}</h2>
                <p className="text-sm text-[#D6DCE5]">
                  Customer: {order.customer.name} ({order.customer.customerCode})
                </p>
                <p className="font-mono-tech text-xs text-[#9AA4B2]">
                  Due: {formatDate(order.dueDate)} • Priority: {order.priority}
                  {shop?.gstEnabled && shop?.gstin ? ` • GSTIN: ${shop.gstin}` : ""}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4 rounded-xl border border-dashed border-[#CFD6E0] bg-white p-3 text-[#111418]">
              {qrDataUrl && <img src={qrDataUrl} alt={`QR code for ${order.orderNumber}`} className="h-24 w-24" />}
              <div className="text-xs max-w-[140px]">
                <p className="font-bold">Scan to Track</p>
                <p className="font-mono-tech text-[11px] text-[#5B626E] break-all">{trackUrl}</p>
              </div>
            </div>
          </CardContent>
          <div className="ruler-divider" />
        </Card>

        {/* Garments & Frozen Measurement Snapshots */}
        <div className="space-y-4">
          {order.garments.map((g: any) => {
            const snap = JSON.parse(g.measurementSnapshotJson || "{}");
            const stageIdx = GARMENT_STAGES.indexOf(g.stage);
            return (
              <Card key={g.id}>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>{g.garmentCode} — {g.title}</CardTitle>
                    <p className="text-xs text-[#5B626E]">
                      Tailor: {g.assignedTailor?.name || "Unassigned"} • Due {formatDate(g.dueDate)}
                      {g.reworkCount > 0 ? ` • Reworks: ${g.reworkCount}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={g.stage === "READY" || g.stage === "DELIVERED" ? "success" : "info"}>
                      {STAGE_LABELS[g.stage as GarmentStage]?.[lang === "HI" ? "hi" : "en"] || g.stage}
                    </Badge>
                    {user?.role !== "TAILOR" && (
                      <span className="text-sm font-bold">{formatINR(g.stitchingCharge)}</span>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Frozen Measurement Snapshot */}
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#5B626E]">
                      Locked Measurement Snapshot ({snap.unit || "INCHES"})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(snap.measurements || {}).map(([k, v]) => (
                        <span key={k} className="rounded-lg border border-[#CFD6E0] bg-[#F4F6F9] px-3 py-1 text-xs">
                          <span className="capitalize text-[#5B626E]">{k}:</span> <strong>{String(v)}</strong>
                        </span>
                      ))}
                    </div>
                  </div>

                  {g.designNotes && (
                    <p className="text-sm text-[#353C47]">
                      <strong>Design Notes:</strong> {g.designNotes}
                    </p>
                  )}

                  {/* Stage Controls */}
                  <div className="no-print flex flex-wrap items-center gap-2 border-t border-[#DCE3EC] pt-3">
                    <Select
                      aria-label={`Change stage for ${g.garmentCode}`}
                      value={g.stage}
                      onChange={(e) => {
                        const target = e.target.value;
                        const targetIdx = GARMENT_STAGES.indexOf(target as GarmentStage);
                        if (targetIdx < stageIdx) {
                          setReworkTarget({ id: g.id, toStage: target });
                        } else {
                          stageMutation.mutate({ id: g.id, toStage: target });
                        }
                      }}
                      className="max-w-xs"
                    >
                      {GARMENT_STAGES.map((st) => (
                        <option
                          key={st}
                          value={st}
                          disabled={user?.role === "TAILOR" && st === "DELIVERED"}
                        >
                          {STAGE_LABELS[st][lang === "HI" ? "hi" : "en"]}
                        </option>
                      ))}
                    </Select>

                    {stageIdx > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setReworkTarget({ id: g.id, toStage: GARMENT_STAGES[stageIdx - 1] })
                        }
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Rework
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Fabric Custody & Payment Ledger */}
        {user?.role !== "TAILOR" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Customer-Supplied Fabric Custody</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {order.fabrics.length === 0 ? (
                  <p className="text-sm text-[#5B626E]">No fabric custody entries logged.</p>
                ) : (
                  order.fabrics.map((f: any) => (
                    <div key={f.id} className="rounded-xl border border-[#CFD6E0] p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <strong>{f.color} {f.fabricType}</strong>
                        <Badge tone={f.customerAcknowledged ? "success" : "accent"}>
                          {f.customerAcknowledged ? "Customer Ack" : "Pending Ack"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-[#5B626E]">
                        Received: {f.metersReceived}m • Used: {f.metersUsed}m • Returned: {f.metersReturned}m • Waste: {f.metersWasted}m
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Billing & Append-Only Payment Ledger</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F4F6F9] p-3 text-center text-sm">
                  <div>
                    <p className="text-xs text-[#5B626E]">Total</p>
                    <p className="font-bold">{formatINR(order.totalAmount)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5B626E]">Net Paid</p>
                    <p className="font-bold text-[#145A3E]">{formatINR(order.ledger?.netPaid)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#5B626E]">Balance</p>
                    <p className="font-bold text-[#1E3246]">{formatINR(order.ledger?.balanceDue)}</p>
                  </div>
                </div>

                {order.payments.map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between border-b border-[#DCE3EC] py-2 text-sm">
                    <div>
                      <p className="font-medium">
                        {p.receiptNumber} • {p.entryType} ({p.method})
                      </p>
                      <p className="text-xs text-[#5B626E]">
                        {formatDate(p.createdAt)} {p.referenceNo ? `• Ref: ${p.referenceNo}` : ""}
                      </p>
                    </div>
                    <span className={`font-bold ${p.entryType === "REFUND" ? "text-[#A12335]" : "text-[#145A3E]"}`}>
                      {p.entryType === "REFUND" ? "-" : "+"}
                      {formatINR(p.amount)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Record Payment / Refund Modal */}
      <ModalDialog open={payOpen} onClose={() => setPayOpen(false)} title="Record Payment or Refund">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            payMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Entry Type</label>
              <Select value={entryType} onChange={(e) => setEntryType(e.target.value as any)}>
                <option value="PART">Part Payment</option>
                <option value="FINAL">Final Settlement</option>
                <option value="REFUND">Refund (New Record)</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Method</label>
              <Select value={method} onChange={(e) => setMethod(e.target.value as any)}>
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
              </Select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Amount (₹) *</label>
            <Input type="number" step="0.01" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">UPI / Transaction Reference</label>
            <Input value={refNo} onChange={(e) => setRefNo(e.target.value)} placeholder="Optional" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Notes</label>
            <Input value={payNotes} onChange={(e) => setPayNotes(e.target.value)} placeholder="Settlement / refund reason" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setPayOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={payMutation.isPending}>
              Save Immutable Entry
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Mandatory Rework Reason Modal */}
      <ModalDialog
        open={!!reworkTarget}
        onClose={() => setReworkTarget(null)}
        title="Rework Reason Required"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (reworkTarget) {
              stageMutation.mutate({
                id: reworkTarget.id,
                toStage: reworkTarget.toStage,
                reason: reworkReason,
              });
            }
          }}
          className="space-y-4"
        >
          <p className="text-sm text-[#5B626E]">
            Moving a garment backward logs a rework event. Please explain why rework is needed:
          </p>
          <Input
            value={reworkReason}
            onChange={(e) => setReworkReason(e.target.value)}
            placeholder="e.g. Sleeve round needs 0.5 inch tapering after trial"
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReworkTarget(null)}>Cancel</Button>
            <Button type="submit" variant="destructive" disabled={stageMutation.isPending}>
              Confirm Rework
            </Button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
