"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FashionVillaLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { formatINR } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";

interface GarmentDraft {
  garmentType: string;
  title: string;
  assignedTailorId: string;
  sourceProfileId: string;
  unit: "INCHES" | "CM";
  measurements: Record<string, string>;
  designNotes: string;
  stitchingCharge: number;
  dueDate: string;
}

function NewOrderInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify, lang } = useAuth();

  const defaultDue = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const [customerId, setCustomerId] = useState(searchParams.get("customerId") || "");
  const [dueDate, setDueDate] = useState(defaultDue);
  const [priority, setPriority] = useState<"NORMAL" | "URGENT">("NORMAL");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountReason, setDiscountReason] = useState("");
  const [notes, setNotes] = useState("");

  // Customer-supplied fabric intake
  const [includeFabric, setIncludeFabric] = useState(true);
  const [fabricType, setFabricType] = useState("");
  const [fabricColor, setFabricColor] = useState("");
  const [metersReceived, setMetersReceived] = useState(2.5);
  const [fabricCondition, setFabricCondition] = useState("Clean roll, selvedge intact");
  const [fabricAck, setFabricAck] = useState(true);

  // Advance payment
  const [advanceAmount, setAdvanceAmount] = useState(0);
  const [advanceMethod, setAdvanceMethod] = useState<"CASH" | "UPI" | "CARD">("UPI");
  const [advanceRef, setAdvanceRef] = useState("");

  const [garments, setGarments] = useState<GarmentDraft[]>([
    {
      garmentType: "SHIRT",
      title: "Bespoke Tailored Shirt",
      assignedTailorId: "",
      sourceProfileId: "",
      unit: "INCHES",
      measurements: {},
      designNotes: "",
      stitchingCharge: 850,
      dueDate: defaultDue,
    },
  ]);

  const { data: custRes } = useQuery({
    queryKey: ["customers-all"],
    queryFn: () => apiRequest<{ customers: any[] }>("/api/customers"),
  });
  const { data: tailorsRes } = useQuery({
    queryKey: ["tailors"],
    queryFn: () => apiRequest<{ tailors: any[] }>("/api/staff/tailors"),
  });
  const { data: tplRes } = useQuery({
    queryKey: ["measurement-templates"],
    queryFn: () => apiRequest<{ templates: any[] }>("/api/measurements/templates"),
  });
  const { data: custMeasures } = useQuery({
    queryKey: ["customer-measures", customerId],
    queryFn: () => apiRequest<{ profiles: any[] }>(`/api/measurements/customer/${customerId}`),
    enabled: !!customerId,
  });

  const customers = custRes?.customers || [];
  const tailors = tailorsRes?.tailors || [];
  const templates = tplRes?.templates || [];
  const savedProfiles = (custMeasures?.profiles || []).filter((p) => p.isLatest);

  useEffect(() => {
    if (!customerId && customers.length > 0) {
      setCustomerId(customers[0].id);
    }
  }, [customers, customerId]);

  const applySavedProfile = (idx: number, garmentType: string) => {
    const match = savedProfiles.find((p) => p.garmentType === garmentType);
    const tpl = templates.find((t) => t.garmentType === garmentType);
    setGarments((prev) =>
      prev.map((g, i) => {
        if (i !== idx) return g;
        const parsed = match ? JSON.parse(match.measurementsJson || "{}") : {};
        return {
          ...g,
          garmentType,
          title: tpl ? tpl.en : garmentType,
          stitchingCharge: tpl ? tpl.defaultPrice : g.stitchingCharge,
          sourceProfileId: match ? match.id : "",
          unit: match ? match.unit : "INCHES",
          measurements: Object.fromEntries(
            Object.entries(parsed).map(([k, v]) => [k, String(v)])
          ),
        };
      })
    );
  };

  const subtotal = garments.reduce((s, g) => s + Number(g.stitchingCharge || 0), 0);
  const estimatedTotal = Math.max(0, subtotal - Number(discountAmount || 0));

  const createOrder = useMutation({
    mutationFn: () =>
      apiRequest<{ order: { id: string; orderNumber: string } }>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          customerId,
          dueDate,
          priority,
          discountAmount: Number(discountAmount || 0),
          discountReason: discountReason || null,
          notes: notes || null,
          garments: garments.map((g) => ({
            ...g,
            assignedTailorId: g.assignedTailorId || null,
            sourceProfileId: g.sourceProfileId || null,
            stitchingCharge: Number(g.stitchingCharge),
          })),
          fabrics:
            includeFabric && fabricType.trim()
              ? [
                  {
                    fabricType,
                    color: fabricColor || "Assorted",
                    metersReceived: Number(metersReceived),
                    conditionNotes: fabricCondition,
                    customerAcknowledged: fabricAck,
                  },
                ]
              : [],
          advancePayment:
            Number(advanceAmount) > 0
              ? {
                  amount: Number(advanceAmount),
                  method: advanceMethod,
                  referenceNo: advanceRef || null,
                }
              : null,
        }),
      }),
    onSuccess: (res) => {
      notify(`Created Order ${res.order.orderNumber}`);
      router.push(`/app/orders/${res.order.id}`);
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  return (
    <AppShell>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createOrder.mutate();
        }}
        className="space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">New Tailoring Order</h1>
            <p className="text-sm text-[#5B626E]">
              Locks a measurement snapshot per garment + logs customer-supplied fabric custody
            </p>
          </div>
          <Button type="submit" variant="accent" size="lg" disabled={createOrder.isPending}>
            {createOrder.isPending ? "Creating Order…" : `Create Order (${formatINR(estimatedTotal)})`}
          </Button>
        </div>

        {/* Customer & Order Meta */}
        <Card>
          <CardHeader><CardTitle>1. Customer & Delivery Schedule</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="ord-cust" className="mb-1 block text-xs font-medium">Customer *</label>
              <Select id="ord-cust" value={customerId} onChange={(e) => setCustomerId(e.target.value)} required>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="ord-due" className="mb-1 block text-xs font-medium">Overall Due Date *</label>
              <Input id="ord-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="ord-pri" className="mb-1 block text-xs font-medium">Priority</label>
              <Select id="ord-pri" value={priority} onChange={(e) => setPriority(e.target.value as any)}>
                <option value="NORMAL">Normal</option>
                <option value="URGENT">Urgent</option>
              </Select>
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="ord-notes" className="mb-1 block text-xs font-medium">Order Notes</label>
              <Input id="ord-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Occasion, trial preference, special instructions…" />
            </div>
          </CardContent>
        </Card>

        {/* Garments */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>2. Garments & Frozen Measurement Snapshots</CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setGarments((prev) => [
                  ...prev,
                  {
                    garmentType: "TROUSERS",
                    title: "Trousers / Pants",
                    assignedTailorId: "",
                    sourceProfileId: "",
                    unit: "INCHES",
                    measurements: {},
                    designNotes: "",
                    stitchingCharge: 950,
                    dueDate,
                  },
                ])
              }
            >
              <Plus className="h-4 w-4" /> Add Garment
            </Button>
          </CardHeader>
          <CardContent className="space-y-6">
            {garments.map((g, idx) => {
              const tpl = templates.find((t) => t.garmentType === g.garmentType) || templates[0];
              return (
                <div key={idx} className="rounded-2xl border border-[#CFD6E0] bg-[#F4F6F9]/50 p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[#1E3246]">Garment #{idx + 1}</span>
                    {garments.length > 1 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setGarments((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-4 w-4 text-[#A12335]" />
                      </Button>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Garment Type</label>
                      <Select
                        value={g.garmentType}
                        onChange={(e) => applySavedProfile(idx, e.target.value)}
                      >
                        {templates.map((t) => (
                          <option key={t.garmentType} value={t.garmentType}>
                            {lang === "HI" ? t.hi : t.en}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Title / Description</label>
                      <Input
                        value={g.title}
                        onChange={(e) =>
                          setGarments((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                          )
                        }
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Assign Tailor</label>
                      <Select
                        value={g.assignedTailorId}
                        onChange={(e) =>
                          setGarments((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, assignedTailorId: e.target.value } : item
                            )
                          )
                        }
                      >
                        <option value="">Unassigned</option>
                        {tailors.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name} ({t.specialty})
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Stitching Charge (₹)</label>
                      <Input
                        type="number"
                        min={0}
                        value={g.stitchingCharge}
                        onChange={(e) =>
                          setGarments((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, stitchingCharge: Number(e.target.value) } : item
                            )
                          )
                        }
                        required
                      />
                    </div>
                  </div>

                  {tpl && (
                    <div>
                      <p className="mb-2 text-xs font-semibold text-[#5B626E]">
                        Measurement Snapshot ({g.unit}) {g.sourceProfileId ? "• Loaded from latest saved profile" : ""}
                      </p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                        {tpl.fields.map((f: any) => (
                          <div key={f.key}>
                            <label className="mb-1 block text-[11px] text-[#5B626E]">
                              {lang === "HI" ? f.hi : f.en}
                            </label>
                            <Input
                              inputMode="decimal"
                              placeholder={f.placeholder}
                              value={g.measurements[f.key] || ""}
                              onChange={(e) =>
                                setGarments((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          measurements: { ...item.measurements, [f.key]: e.target.value },
                                        }
                                      : item
                                  )
                                )
                              }
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-medium">Design & Collar / Cut Notes</label>
                    <Input
                      value={g.designNotes}
                      onChange={(e) =>
                        setGarments((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, designNotes: e.target.value } : item))
                        )
                      }
                      placeholder="Mandarin collar, contrast piping, concealed zip…"
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Customer-Supplied Fabric Custody */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>3. Customer-Supplied Fabric Custody</CardTitle>
            <label className="inline-flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={includeFabric}
                onChange={(e) => setIncludeFabric(e.target.checked)}
                className="h-4 w-4 accent-[#1E3246]"
              />
              Customer brought fabric now
            </label>
          </CardHeader>
          {includeFabric && (
            <CardContent className="grid gap-4 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium">Fabric Type</label>
                <Input value={fabricType} onChange={(e) => setFabricType(e.target.value)} placeholder="e.g. Pure Linen / Silk" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Colour / Pattern</label>
                <Input value={fabricColor} onChange={(e) => setFabricColor(e.target.value)} placeholder="Ivory / Maroon Zari" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Metres Received</label>
                <Input
                  type="number"
                  step="0.05"
                  min={0.1}
                  value={metersReceived}
                  onChange={(e) => setMetersReceived(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Condition Notes</label>
                <Input value={fabricCondition} onChange={(e) => setFabricCondition(e.target.value)} />
              </div>
              <div className="sm:col-span-4">
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={fabricAck}
                    onChange={(e) => setFabricAck(e.target.checked)}
                    className="h-4 w-4 accent-[#1E3246]"
                  />
                  Customer acknowledged fabric metres & condition at counter
                </label>
              </div>
            </CardContent>
          )}
        </Card>

        {/* Billing & Advance */}
        <Card>
          <CardHeader><CardTitle>4. Discount & Advance Payment</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Discount (₹)</label>
              <Input
                type="number"
                min={0}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Discount Reason</label>
              <Input value={discountReason} onChange={(e) => setDiscountReason(e.target.value)} placeholder="Optional" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Advance Paid (₹)</label>
              <Input
                type="number"
                min={0}
                value={advanceAmount}
                onChange={(e) => setAdvanceAmount(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Method & Ref</label>
              <div className="flex gap-2">
                <Select value={advanceMethod} onChange={(e) => setAdvanceMethod(e.target.value as any)}>
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                </Select>
                <Input value={advanceRef} onChange={(e) => setAdvanceRef(e.target.value)} placeholder="UPI Ref" />
              </div>
            </div>
          </CardContent>
        </Card>
      </form>
    </AppShell>
  );
}

export default function NewOrderPage() {
  return (
    <Suspense fallback={<AppShell><FashionVillaLoader label="Loading order builder…" /></AppShell>}>
      <NewOrderInner />
    </Suspense>
  );
}
