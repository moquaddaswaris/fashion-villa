"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";

export default function SettingsPage() {
  const { user, lang, notify } = useAuth();
  const qc = useQueryClient();

  const { data: settingsRes } = useQuery({
    queryKey: ["shop-settings"],
    queryFn: () => apiRequest<{ settings: any }>("/api/settings"),
  });

  const { data: auditRes } = useQuery({
    queryKey: ["audit-logs"],
    queryFn: () => apiRequest<{ logs: any[] }>("/api/settings/audit-logs"),
    enabled: user?.role === "OWNER",
  });

  const { data: notifRes } = useQuery({
    queryKey: ["notification-logs"],
    queryFn: () => apiRequest<{ notifications: any[] }>("/api/settings/notifications"),
  });

  const [shopName, setShopName] = useState("Fashion Villa");
  const [brandName, setBrandName] = useState("StitchVilla");
  const [tagline, setTagline] = useState("We Make According To Your Choice");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstin, setGstin] = useState("");
  const [cgstRate, setCgstRate] = useState("2.5");
  const [sgstRate, setSgstRate] = useState("2.5");
  const [maxDiscount, setMaxDiscount] = useState("15");
  const [maxRefund, setMaxRefund] = useState("1000");
  const [payModel, setPayModel] = useState("BOTH");

  useEffect(() => {
    const s = settingsRes?.settings;
    if (!s) return;
    setShopName(s.shopName || "Fashion Villa");
    setBrandName(s.brandName || "StitchVilla");
    setTagline(s.tagline || "We Make According To Your Choice");
    setPhone(s.phone || "");
    setEmail(s.email || "");
    setAddress(s.address || "");
    setGstEnabled(Boolean(s.gstEnabled));
    setGstin(s.gstin || "");
    setCgstRate(String(s.cgstRate));
    setSgstRate(String(s.sgstRate));
    setMaxDiscount(String(s.managerMaxDiscountPct));
    setMaxRefund(String(s.managerMaxRefundAmt));
    setPayModel(s.defaultPayModel || "BOTH");
  }, [settingsRes]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/settings", {
        method: "PATCH",
        body: JSON.stringify({
          shopName,
          brandName,
          tagline,
          phone,
          email,
          address,
          gstEnabled,
          gstin,
          cgstRate: Number(cgstRate),
          sgstRate: Number(sgstRate),
          managerMaxDiscountPct: Number(maxDiscount),
          managerMaxRefundAmt: Number(maxRefund),
          defaultPayModel: payModel,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["shop-settings"] });
      qc.invalidateQueries({ queryKey: ["public-info"] });
      qc.invalidateQueries({ queryKey: ["audit-logs"] });
      notify("Shop settings updated");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  const isOwner = user?.role === "OWNER";

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">{tr("settings", lang)}</h1>
          <p className="text-sm text-[#5B626E]">
            Owner controls for shop profile, GST, manager limits, email delivery log &amp; audit trail
          </p>
        </div>

        <Card>
          <CardHeader><CardTitle>Shop Profile, GST &amp; Manager Caps</CardTitle></CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMutation.mutate();
              }}
              className="grid gap-4 sm:grid-cols-3"
            >
              <div>
                <label className="mb-1 block text-xs font-medium">Shop Name</label>
                <Input value={shopName} disabled={!isOwner} onChange={(e) => setShopName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">System Name</label>
                <Input value={brandName} disabled={!isOwner} onChange={(e) => setBrandName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Tagline</label>
                <Input value={tagline} disabled={!isOwner} onChange={(e) => setTagline(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Shop Phone</label>
                <Input value={phone} disabled={!isOwner} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Shop Email</label>
                <Input type="email" value={email} disabled={!isOwner} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Shop Address</label>
                <Input value={address} disabled={!isOwner} onChange={(e) => setAddress(e.target.value)} />
              </div>

              <label className="sm:col-span-3 inline-flex items-center gap-2 text-sm font-medium pt-2 border-t border-dashed border-[#CFD6E0]">
                <input
                  type="checkbox"
                  checked={gstEnabled}
                  disabled={!isOwner}
                  onChange={(e) => setGstEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#1E3246]"
                />
                Enable GST on Fashion Villa Invoices
              </label>

              <div>
                <label className="mb-1 block text-xs font-medium">GSTIN</label>
                <Input value={gstin} disabled={!isOwner} onChange={(e) => setGstin(e.target.value)} placeholder="08AABCU9603R1ZM" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">CGST % / SGST %</label>
                <div className="flex gap-2">
                  <Input type="number" step="0.5" value={cgstRate} disabled={!isOwner} onChange={(e) => setCgstRate(e.target.value)} />
                  <Input type="number" step="0.5" value={sgstRate} disabled={!isOwner} onChange={(e) => setSgstRate(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Default Tailor Pay Model</label>
                <Select value={payModel} disabled={!isOwner} onChange={(e) => setPayModel(e.target.value)}>
                  <option value="BOTH">Salary + Piece Rate</option>
                  <option value="SALARY">Salary Only</option>
                  <option value="PIECE_RATE">Piece Rate Only</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Manager Max Discount (%)</label>
                <Input type="number" value={maxDiscount} disabled={!isOwner} onChange={(e) => setMaxDiscount(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Manager Max Refund (₹)</label>
                <Input type="number" value={maxRefund} disabled={!isOwner} onChange={(e) => setMaxRefund(e.target.value)} />
              </div>

              {isOwner && (
                <div className="sm:col-span-3 flex justify-end">
                  <Button type="submit" variant="accent" disabled={saveMutation.isPending}>
                    Save All Settings
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>

        {isOwner && (
          <Card>
            <CardHeader><CardTitle>Immutable Audit Log</CardTitle></CardHeader>
            <CardContent className="space-y-2 max-h-96 overflow-y-auto">
              {(auditRes?.logs || []).map((log) => (
                <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3EC] py-2 text-sm">
                  <div>
                    <Badge tone="neutral">{log.action}</Badge>{" "}
                    <span className="font-medium">{log.summary}</span>
                  </div>
                  <span className="text-xs text-[#5B626E]">
                    {log.actorName} ({log.actorRole}) • {formatDate(log.createdAt)}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader><CardTitle>Email Delivery Log</CardTitle></CardHeader>
          <CardContent className="space-y-2 max-h-72 overflow-y-auto">
            {(notifRes?.notifications || []).filter((n) => n.channel === "EMAIL").map((n) => (
              <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3EC] py-2 text-xs">
                <div>
                  <Badge tone="info">EMAIL</Badge>{" "}
                  <strong>{n.recipient}</strong>: {n.message}
                </div>
                <Badge tone={n.status.startsWith("SENT") ? "success" : "accent"}>{n.status}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
