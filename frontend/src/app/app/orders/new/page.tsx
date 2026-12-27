"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { WireframePageLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { formatINR, safeJsonParse } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";

interface GarmentDraft {
  garmentType: string;
  title: string;
  assignedTailorId: string;
  sourceProfileId: string;
  unit: "INCHES" | "CM";
  measurements: Record<string, string>;
  clothMeters: string;
  designNotes: string;
  stitchingCharge: number;
  dueDate: string;
}

function getLocalDateTimeValue(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function NewOrderInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify, lang } = useAuth();

  const defaultDue = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  // Customer details (inline walk-in or matched existing customer)
  const initialCustomerId = searchParams.get("customerId") || "";
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerAddress, setCustomerAddress] = useState("Gaya, Bihar");
  const [matchedCustomer, setMatchedCustomer] = useState<{
    id: string;
    name: string;
    customerCode: string;
  } | null>(null);
  const [phoneChecking, setPhoneChecking] = useState(false);

  // Order date & time synced with today's live clock unless manually edited
  const [orderDateTime, setOrderDateTime] = useState(() => getLocalDateTimeValue());
  const [autoSyncTime, setAutoSyncTime] = useState(true);

  const [dueDate, setDueDate] = useState(defaultDue);
  const [priority, setPriority] = useState<"NORMAL" | "URGENT">("NORMAL");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountReason, setDiscountReason] = useState("");

  // Advance payment
  const [advanceAmount, setAdvanceAmount] = useState(0);
  const [advanceMethod, setAdvanceMethod] = useState<"CASH" | "UPI" | "CARD">("UPI");

  const [garments, setGarments] = useState<GarmentDraft[]>([
    {
      garmentType: "SHIRT",
      title: "Shirt / Formal Shirt",
      assignedTailorId: "",
      sourceProfileId: "",
      unit: "INCHES",
      measurements: {},
      clothMeters: "",
      designNotes: "",
      stitchingCharge: 850,
      dueDate: defaultDue,
    },
  ]);

  const { data: initialCustRes } = useQuery({
    queryKey: ["customer-prefill", initialCustomerId],
    queryFn: () => apiRequest<{ customer: any }>(`/api/customers/${initialCustomerId}`),
    enabled: !!initialCustomerId,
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

  const tailors = tailorsRes?.tailors || [];
  const templates = tplRes?.templates || [];
  const savedProfiles = (custMeasures?.profiles || []).filter((p) => p.isLatest);

  // Keep Order Date & Time synced to today's clock when autoSyncTime is active
  useEffect(() => {
    if (!autoSyncTime) return;
    setOrderDateTime(getLocalDateTimeValue());
    const id = setInterval(() => {
      setOrderDateTime(getLocalDateTimeValue());
    }, 15000);
    return () => clearInterval(id);
  }, [autoSyncTime]);

  // Pre-fill customer fields if ?customerId= query param was passed
  useEffect(() => {
    const found = initialCustRes?.customer;
    if (found) {
      setCustomerId(found.id);
      setCustomerName(found.name || "");
      setCustomerPhone(found.phone || "");
      setCustomerEmail(found.email || "");
      setCustomerAddress(found.address || "Gaya, Bihar");
      setMatchedCustomer({ id: found.id, name: found.name, customerCode: found.customerCode });
    }
  }, [initialCustRes]);

  // Automatically look up existing customer in DB when phone number is entered
  useEffect(() => {
    const cleaned = customerPhone.trim();
    const digitsOnly = cleaned.replace(/\D/g, "");
    if (digitsOnly.length < 8) {
      if (matchedCustomer) {
        setMatchedCustomer(null);
        setCustomerId("");
      }
      setPhoneChecking(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setPhoneChecking(true);
      try {
        const res = await apiRequest<{
          found: boolean;
          customer: any;
          profiles: any[];
        }>(`/api/customers/by-phone?phone=${encodeURIComponent(cleaned)}`);
        if (cancelled) return;
        if (res.found && res.customer) {
          setCustomerId(res.customer.id);
          setCustomerName(res.customer.name || "");
          setCustomerEmail(res.customer.email || "");
          setCustomerAddress(res.customer.address || "Gaya, Bihar");
          setMatchedCustomer({
            id: res.customer.id,
            name: res.customer.name,
            customerCode: res.customer.customerCode,
          });
          // Pre-fill first garment measurements if user hasn't typed them yet
          if (res.profiles?.length) {
            setGarments((prev) =>
              prev.map((g, i) => {
                if (i !== 0 || Object.keys(g.measurements).length > 0) return g;
                const match = res.profiles.find((p) => p.garmentType === g.garmentType);
                if (!match) return g;
                const parsed = safeJsonParse<Record<string, unknown>>(match.measurementsJson, {});
                return {
                  ...g,
                  sourceProfileId: match.id,
                  unit: match.unit || "INCHES",
                  measurements: Object.fromEntries(
                    Object.entries(parsed).map(([k, v]) => [k, String(v)])
                  ),
                };
              })
            );
          }
        } else {
          setCustomerId("");
          setMatchedCustomer(null);
        }
      } catch {
        // Ignore lookup error and allow normal entry
      } finally {
        if (!cancelled) setPhoneChecking(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerPhone]);

  const applySavedProfile = (idx: number, garmentType: string) => {
    const match = savedProfiles.find((p) => p.garmentType === garmentType);
    const tpl = templates.find((t) => t.garmentType === garmentType);
    setGarments((prev) =>
      prev.map((g, i) => {
        if (i !== idx) return g;
        const parsed = match ? safeJsonParse<Record<string, unknown>>(match.measurementsJson, {}) : {};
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
  const estimatedBalance = Math.max(0, estimatedTotal - Number(advanceAmount || 0));

  const createOrder = useMutation({
    mutationFn: () => {
      const parsedOrderDate = orderDateTime ? new Date(orderDateTime).toISOString() : new Date().toISOString();
      return apiRequest<{ order: { id: string; orderNumber: string } }>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          customerId: customerId || null,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim() || null,
          customerAddress: customerAddress.trim() || "Gaya, Bihar",
          orderDate: parsedOrderDate,
          dueDate,
          priority,
          discountAmount: Number(discountAmount || 0),
          discountReason: discountReason || null,
          notes: null,
          garments: garments.map((g) => ({
            ...g,
            assignedTailorId: g.assignedTailorId || null,
            sourceProfileId: g.sourceProfileId || null,
            clothMeters: g.clothMeters.trim() ? Number(g.clothMeters) : null,
            stitchingCharge: Number(g.stitchingCharge),
          })),
          fabrics: [],
          advancePayment:
            Number(advanceAmount) > 0
              ? {
                  amount: Number(advanceAmount),
                  method: advanceMethod,
                }
              : null,
        }),
      });
    },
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
        <div>
          <h1 className="font-display text-3xl font-bold">New Tailoring Order</h1>
          <p className="text-sm text-[#5B626E]">
            Enter customer details, order date &amp; time, garment measurements, and payment
          </p>
        </div>

        {/* 1. Customer & Order Date/Time */}
        <Card>
          <CardHeader className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>1. Customer Details &amp; Order Date / Time</CardTitle>
            {matchedCustomer ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EE] px-3 py-1 text-xs font-medium text-[#145A3E]">
                <CheckCircle2 className="h-3.5 w-3.5" /> Existing customer fetched ({matchedCustomer.customerCode})
              </span>
            ) : phoneChecking ? (
              <span className="text-xs text-[#5B626E]">Checking phone number…</span>
            ) : null}
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="cust-phone" className="mb-1 block text-xs font-medium">
                Phone Number *
              </label>
              <Input
                id="cust-phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={customerPhone}
                onChange={(e) => {
                  let d = e.target.value.replace(/\D/g, "");
                  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
                  setCustomerPhone(d.slice(0, 10));
                }}
                placeholder="Enter 10-digit mobile number"
                required
              />
            </div>
            <div>
              <label htmlFor="cust-name" className="mb-1 block text-xs font-medium">
                Customer Name *
              </label>
              <Input
                id="cust-name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Rahul Kumar"
                required
              />
            </div>
            <div>
              <label htmlFor="cust-email" className="mb-1 block text-xs font-medium">
                Email (Optional, for updates)
              </label>
              <Input
                id="cust-email"
                type="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="customer@example.com"
              />
            </div>
            <div>
              <label htmlFor="cust-address" className="mb-1 block text-xs font-medium">
                Address
              </label>
              <Input
                id="cust-address"
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                placeholder="Gaya, Bihar"
              />
            </div>

            <div className="sm:col-span-2">
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="ord-datetime" className="block text-xs font-medium">
                  Order Date &amp; Time *
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setAutoSyncTime(true);
                    setOrderDateTime(getLocalDateTimeValue());
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3246] hover:underline cursor-pointer"
                >
                  <Clock className="h-3 w-3" /> {autoSyncTime ? "Live synced" : "Sync to now"}
                </button>
              </div>
              <Input
                id="ord-datetime"
                type="datetime-local"
                value={orderDateTime}
                onChange={(e) => {
                  setAutoSyncTime(false);
                  setOrderDateTime(e.target.value);
                }}
                required
              />
            </div>

            <div>
              <label htmlFor="ord-due" className="mb-1 block text-xs font-medium">
                Delivery Due Date *
              </label>
              <Input
                id="ord-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="ord-pri" className="mb-1 block text-xs font-medium">
                Priority
              </label>
              <Select id="ord-pri" value={priority} onChange={(e) => setPriority(e.target.value as any)}>
                <option value="NORMAL">Normal</option>
                <option value="URGENT">Urgent</option>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* 2. Garments & Measurements */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>2. Garments &amp; Measurements</CardTitle>
            <Button
              type="button"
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
                    clothMeters: "",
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
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setGarments((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-4 w-4 text-[#A12335]" />
                      </Button>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                        Measurement Snapshot ({g.unit}) {g.sourceProfileId ? "• Loaded from saved profile" : ""}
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

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium">Cloth Brought (Metres)</label>
                      <Input
                        type="number"
                        step="0.05"
                        min={0}
                        placeholder="e.g. 2.25"
                        value={g.clothMeters}
                        onChange={(e) =>
                          setGarments((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, clothMeters: e.target.value } : item))
                          )
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium">Design &amp; Collar / Cut Notes</label>
                      <Input
                        value={g.designNotes}
                        onChange={(e) =>
                          setGarments((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, designNotes: e.target.value } : item))
                          )
                        }
                        placeholder="Mandarin collar, contrast piping, pocket style…"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* 3. Discount & Payment */}
        <Card>
          <CardHeader><CardTitle>3. Discount &amp; Payment</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
              <label className="mb-1 block text-xs font-medium">Payment Method</label>
              <Select value={advanceMethod} onChange={(e) => setAdvanceMethod(e.target.value as any)}>
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="CARD">Card</option>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Bottom Order Total & Submit Button (after payment section) */}
        <Card className="border-[#111418]/25 bg-white">
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid grid-cols-3 gap-6 text-sm">
              <div>
                <p className="text-xs text-[#5B626E]">Total</p>
                <p className="text-lg font-bold text-[#111418]">{formatINR(estimatedTotal)}</p>
              </div>
              <div>
                <p className="text-xs text-[#5B626E]">Advance</p>
                <p className="text-lg font-bold text-[#145A3E]">{formatINR(Number(advanceAmount || 0))}</p>
              </div>
              <div>
                <p className="text-xs text-[#5B626E]">Balance Due</p>
                <p className="text-lg font-bold text-[#A12335]">{formatINR(estimatedBalance)}</p>
              </div>
            </div>
            <Button type="submit" variant="accent" size="lg" className="w-full sm:w-auto" loading={createOrder.isPending} loadingText="Creating Order…">
              {`Create Order (${formatINR(estimatedTotal)})`}
            </Button>
          </CardContent>
        </Card>
      </form>
    </AppShell>
  );
}

export default function NewOrderPage() {
  return (
    <Suspense fallback={<AppShell><WireframePageLoader cards={2} /></AppShell>}>
      <NewOrderInner />
    </Suspense>
  );
}
