"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Ruler } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FashionVillaLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { formatDate, formatINR, safeJsonParse } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/dialog";

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const { lang, notify } = useAuth();
  const qc = useQueryClient();
  const [openMeasure, setOpenMeasure] = useState(false);
  const [garmentType, setGarmentType] = useState("SHIRT");
  const [label, setLabel] = useState("Standard Fit");
  const [unit, setUnit] = useState<"INCHES" | "CM">("INCHES");
  const [values, setValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");

  const { data: customerRes, isLoading } = useQuery({
    queryKey: ["customer", params.id],
    queryFn: () => apiRequest<{ customer: any }>(`/api/customers/${params.id}`),
  });

  const { data: tplRes } = useQuery({
    queryKey: ["measurement-templates"],
    queryFn: () => apiRequest<{ templates: any[] }>("/api/measurements/templates"),
  });

  const templates = tplRes?.templates || [];
  const activeTpl = templates.find((t) => t.garmentType === garmentType) || templates[0];

  useEffect(() => {
    if (!activeTpl) return;
    const init: Record<string, string> = {};
    for (const f of activeTpl.fields) init[f.key] = "";
    setValues(init);
  }, [garmentType, templates.length]);

  const saveMeasure = useMutation({
    mutationFn: () =>
      apiRequest("/api/measurements", {
        method: "POST",
        body: JSON.stringify({
          customerId: params.id,
          garmentType,
          label,
          unit,
          measurements: Object.fromEntries(
            Object.entries(values).filter(([, v]) => String(v).trim() !== "")
          ),
          notes,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customer", params.id] });
      setOpenMeasure(false);
      setNotes("");
      notify("New measurement version saved!");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  if (isLoading || !customerRes) {
    return (
      <AppShell>
        <FashionVillaLoader label="Loading customer profile…" />
      </AppShell>
    );
  }

  const c = customerRes.customer;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/app/customers"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5B626E] hover:text-[#111418]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Customers
            </Link>
            <h1 className="font-display mt-1 text-3xl font-bold">{c.name}</h1>
            <p className="text-sm text-[#5B626E]">
              {c.customerCode} • {c.phone} {c.address ? `• ${c.address}` : ""}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setOpenMeasure(true)}>
              <Ruler className="h-4 w-4" /> Record Measurements
            </Button>
            <Link href={`/app/orders/new?customerId=${c.id}`}>
              <Button variant="accent">
                <Plus className="h-4 w-4" /> Create Order
              </Button>
            </Link>
          </div>
        </div>

        {/* Versioned Measurement Profiles */}
        <Card>
          <CardHeader>
            <CardTitle>Measurement Profiles (Version History)</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {c.measurements.length === 0 ? (
              <p className="text-sm text-[#5B626E]">No measurements recorded yet.</p>
            ) : (
              c.measurements.map((m: any) => {
                const parsed = safeJsonParse<Record<string, any>>(m.measurementsJson, {});
                return (
                  <div key={m.id} className="rounded-xl border border-[#CFD6E0] bg-[#F4F6F9]/60 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-semibold text-[#111418]">
                          {m.garmentType} — {m.label}
                        </span>
                        <p className="text-xs text-[#5B626E]">
                          v{m.version} • {m.unit} • {formatDate(m.createdAt)}
                        </p>
                      </div>
                      <Badge tone={m.isLatest ? "success" : "neutral"}>
                        {m.isLatest ? "Latest" : `v${m.version}`}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(parsed).map(([k, v]) => (
                        <span key={k} className="rounded-md border border-[#CFD6E0] bg-white px-2.5 py-1 text-xs">
                          <span className="capitalize text-[#5B626E]">{k}:</span> <strong>{String(v)}</strong>
                        </span>
                      ))}
                    </div>
                    {m.notes && <p className="text-xs italic text-[#5B626E]">{m.notes}</p>}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Order History */}
        <Card>
          <CardHeader>
            <CardTitle>Order History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {c.orders.length === 0 ? (
              <p className="text-sm text-[#5B626E]">No orders yet.</p>
            ) : (
              c.orders.map((o: any) => (
                <Link
                  key={o.id}
                  href={`/app/orders/${o.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CFD6E0] p-4 hover:bg-[#F4F6F9]"
                >
                  <div>
                    <p className="font-semibold text-[#1E3246]">{o.orderNumber}</p>
                    <p className="text-xs text-[#5B626E]">
                      {o.garments.length} garment(s) • Due {formatDate(o.dueDate)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={o.status === "DELIVERED" || o.status === "READY" ? "success" : "accent"}>
                      {o.status}
                    </Badge>
                    <div className="text-right text-sm">
                      <p className="font-semibold">{formatINR(o.totalAmount)}</p>
                      <p className="text-xs text-[#1E3246]">Bal: {formatINR(o.ledger.balanceDue)}</p>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <ModalDialog open={openMeasure} onClose={() => setOpenMeasure(false)} title="Record Measurement Version">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMeasure.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="m-type" className="mb-1 block text-xs font-medium">Garment Type</label>
              <Select id="m-type" value={garmentType} onChange={(e) => setGarmentType(e.target.value)}>
                {templates.map((t) => (
                  <option key={t.garmentType} value={t.garmentType}>
                    {lang === "HI" ? t.hi : t.en}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="m-label" className="mb-1 block text-xs font-medium">Fit Label</label>
              <Input id="m-label" value={label} onChange={(e) => setLabel(e.target.value)} />
            </div>
            <div>
              <label htmlFor="m-unit" className="mb-1 block text-xs font-medium">Unit</label>
              <Select id="m-unit" value={unit} onChange={(e) => setUnit(e.target.value as "INCHES" | "CM")}>
                <option value="INCHES">Inches</option>
                <option value="CM">Centimetres</option>
              </Select>
            </div>
          </div>

          {activeTpl && (
            <div className="grid gap-3 sm:grid-cols-2">
              {activeTpl.fields.map((f: any) => (
                <div key={f.key}>
                  <label htmlFor={`mf-${f.key}`} className="mb-1 block text-xs font-medium">
                    {lang === "HI" ? `${f.hi} (${f.en})` : `${f.en} (${f.hi})`}
                  </label>
                  <Input
                    id={`mf-${f.key}`}
                    inputMode="decimal"
                    placeholder={f.placeholder}
                    value={values[f.key] || ""}
                    onChange={(e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
          )}

          <div>
            <label htmlFor="m-notes" className="mb-1 block text-xs font-medium">Fitting Notes</label>
            <Input id="m-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Slight slope on left shoulder" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpenMeasure(false)}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={saveMeasure.isPending}>
              Save New Version
            </Button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
