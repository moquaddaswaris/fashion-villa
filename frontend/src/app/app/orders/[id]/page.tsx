"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Download, IndianRupee, Pencil, Printer, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FashionVillaEmblem, WireframePageLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { GARMENT_STAGES, STAGE_LABELS, type GarmentStage } from "@/lib/i18n";
import { formatDate, formatINR, safeJsonParse } from "@/lib/utils";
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
  const [payNotes, setPayNotes] = useState("");

  const [reworkTarget, setReworkTarget] = useState<{ id: string; toStage: string } | null>(null);
  const [reworkReason, setReworkReason] = useState("");

  // Owner Edit Order modal state
  const [editOrderOpen, setEditOrderOpen] = useState(false);
  const [ordDueDate, setOrdDueDate] = useState("");
  const [ordPriority, setOrdPriority] = useState("NORMAL");
  const [ordStatus, setOrdStatus] = useState("IN_PROGRESS");
  const [ordDiscount, setOrdDiscount] = useState("0");
  const [ordDiscountReason, setOrdDiscountReason] = useState("");
  const [ordNotes, setOrdNotes] = useState("");

  // Owner Edit Garment modal state
  const [editGarment, setEditGarment] = useState<any>(null);
  const [gTitle, setGTitle] = useState("");
  const [gCharge, setGCharge] = useState("0");
  const [gPieceRate, setGPieceRate] = useState("0");
  const [gNotes, setGNotes] = useState("");
  const [gClothMeters, setGClothMeters] = useState("");
  const [gTailorId, setGTailorId] = useState("");

  const { data: tailorsRes } = useQuery({
    queryKey: ["tailors-for-order"],
    queryFn: () => apiRequest<{ tailors: any[] }>("/api/staff/tailors"),
    enabled: user?.role === "OWNER",
  });

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["order", params.id],
    queryFn: () => apiRequest<any>(`/api/orders/${params.id}`),
  });

  const stageMutation = useMutation({
    mutationFn: ({ id, toStage, reason }: { id: string; toStage: string; reason?: string }) =>
      apiRequest(`/api/garments/${id}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ toStage, reworkReason: reason || null }),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["order", params.id] });
      setReworkTarget(null);
      setReworkReason("");
      notify("Garment stage updated");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  const updateOrderMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/orders/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          dueDate: ordDueDate,
          priority: ordPriority,
          status: ordStatus,
          discountAmount: Number(ordDiscount || 0),
          discountReason: ordDiscountReason,
          notes: ordNotes,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["order", params.id] });
      setEditOrderOpen(false);
      notify("Order updated");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  const updateGarmentMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/garments/${editGarment.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: gTitle,
          stitchingCharge: Number(gCharge || 0),
          pieceRateAmount: Number(gPieceRate || 0),
          designNotes: gNotes,
          clothMeters: gClothMeters.trim() ? Number(gClothMeters) : null,
          assignedTailorId: gTailorId,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["order", params.id] });
      setEditGarment(null);
      notify("Garment details updated");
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
          notes: payNotes || null,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["order", params.id] });
      setPayOpen(false);
      setAmount("");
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

  if (isLoading) {
    return (
      <AppShell>
        <WireframePageLoader cards={2} />
      </AppShell>
    );
  }

  if (isError || !data?.order) {
    return (
      <AppShell>
        <Card>
          <CardContent className="p-8 text-center space-y-3">
            <h1 className="font-display text-xl font-bold text-[#111418]">Could Not Load Order Details</h1>
            <p className="text-sm text-[#5B626E]">
              {(error as Error)?.message || "Order not found or temporarily unavailable."}
            </p>
            <Link href="/app/orders" className="inline-block">
              <Button variant="outline">Back to Orders</Button>
            </Link>
          </CardContent>
        </Card>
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
            {user?.role === "OWNER" && (
              <Button
                variant="outline"
                onClick={() => {
                  setOrdDueDate(order.dueDate?.slice(0, 10) || "");
                  setOrdPriority(order.priority || "NORMAL");
                  setOrdStatus(order.status || "IN_PROGRESS");
                  setOrdDiscount(String(order.discountAmount ?? 0));
                  setOrdDiscountReason(order.discountReason || "");
                  setOrdNotes(order.notes || "");
                  setEditOrderOpen(true);
                }}
              >
                <Pencil className="h-4 w-4" /> Edit Order
              </Button>
            )}
            {user?.role !== "TAILOR" && user?.role !== "CUTTING_MASTER" && (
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
                  Due: {formatDate(order.dueDate)}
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
            const snap = safeJsonParse<any>(g.measurementSnapshotJson, {});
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
                    {user?.role !== "TAILOR" && user?.role !== "CUTTING_MASTER" && (
                      <span className="text-sm font-bold">{formatINR(g.stitchingCharge)}</span>
                    )}
                    {user?.role === "OWNER" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditGarment(g);
                          setGTitle(g.title || "");
                          setGCharge(String(g.stitchingCharge ?? 0));
                          setGPieceRate(String(g.pieceRateAmount ?? 0));
                          setGNotes(g.designNotes || "");
                          setGClothMeters(snap.clothMeters != null ? String(snap.clothMeters) : "");
                          setGTailorId(g.assignedTailor?.id || "");
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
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

                  {(snap.clothMeters != null || g.designNotes) && (
                    <div className="space-y-1 text-sm text-[#353C47]">
                      {snap.clothMeters != null && (
                        <p>
                          <strong>Cloth Brought:</strong> {snap.clothMeters} metres
                        </p>
                      )}
                      {g.designNotes && (
                        <p>
                          <strong>Design Notes:</strong> {g.designNotes}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Stage Controls */}
                  <div className="no-print flex flex-wrap items-center gap-2 border-t border-[#DCE3EC] pt-3">
                    <Select
                      aria-label={`Change stage for ${g.garmentCode}`}
                      value={g.stage}
                      disabled={stageMutation.isPending}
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
                          disabled={(user?.role === "TAILOR" || user?.role === "CUTTING_MASTER") && st === "DELIVERED"}
                        >
                          {STAGE_LABELS[st][lang === "HI" ? "hi" : "en"]}
                        </option>
                      ))}
                    </Select>

                    {stageMutation.isPending && stageMutation.variables?.id === g.id && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3246]">
                        <progress aria-hidden="true" className="fv-btn-spinner" /> Updating…
                      </span>
                    )}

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

        {/* Payment Ledger */}
        {user?.role !== "TAILOR" && user?.role !== "CUTTING_MASTER" && (
          <div>
            <Card>
              <CardHeader><CardTitle>Billing & Payment Ledger</CardTitle></CardHeader>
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
            <Button type="submit" variant="destructive" loading={stageMutation.isPending} loadingText="Saving…">
              Confirm Rework
            </Button>
          </div>
        </form>
      </ModalDialog>

      {/* Owner Edit Order Modal */}
      <ModalDialog open={editOrderOpen} onClose={() => setEditOrderOpen(false)} title={`Edit Order ${order.orderNumber}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateOrderMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Due Date</label>
              <Input type="date" value={ordDueDate} onChange={(e) => setOrdDueDate(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Priority</label>
              <Select value={ordPriority} onChange={(e) => setOrdPriority(e.target.value)}>
                <option value="NORMAL">Normal</option>
                <option value="URGENT">Urgent</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <Select value={ordStatus} onChange={(e) => setOrdStatus(e.target.value)}>
                <option value="OPEN">OPEN</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="READY">READY</option>
                <option value="DELIVERED">DELIVERED</option>
              </Select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Discount (₹)</label>
              <Input type="number" min={0} value={ordDiscount} onChange={(e) => setOrdDiscount(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Discount Reason</label>
              <Input value={ordDiscountReason} onChange={(e) => setOrdDiscountReason(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Order Notes</label>
            <Input value={ordNotes} onChange={(e) => setOrdNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditOrderOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={updateOrderMutation.isPending}>Save Order</Button>
          </div>
        </form>
      </ModalDialog>

      {/* Owner Edit Garment Modal */}
      <ModalDialog open={!!editGarment} onClose={() => setEditGarment(null)} title={`Edit Garment ${editGarment?.garmentCode || ""}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateGarmentMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-medium">Garment Title *</label>
            <Input value={gTitle} onChange={(e) => setGTitle(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Stitching Charge (₹)</label>
              <Input type="number" min={0} value={gCharge} onChange={(e) => setGCharge(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Tailor Piece Rate (₹)</label>
              <Input type="number" min={0} value={gPieceRate} onChange={(e) => setGPieceRate(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Assign Tailor</label>
              <Select value={gTailorId} onChange={(e) => setGTailorId(e.target.value)}>
                <option value="">Unassigned</option>
                {(tailorsRes?.tailors || []).map((t: any) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </Select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Cloth Brought (Metres)</label>
              <Input type="number" step="0.05" min={0} value={gClothMeters} onChange={(e) => setGClothMeters(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Design Notes</label>
              <Input value={gNotes} onChange={(e) => setGNotes(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setEditGarment(null)}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={updateGarmentMutation.isPending}>Save Garment</Button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
