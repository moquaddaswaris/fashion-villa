"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe, LogOut, ShieldCheck, Store } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { ROLE_LABELS, tr, type Role } from "@/lib/i18n";
import { formatDate, safeJsonParse } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";

interface StaffSessionRow {
  userId: string;
  name: string;
  phone: string;
  role: string;
  isActive: boolean;
  activeDevices: number;
  lastLoginAt: string | null;
}

export default function SettingsPage() {
  const { user, lang, notify } = useAuth();
  const qc = useQueryClient();
  const isOwner = user?.role === "OWNER";

  const { data: settingsRes } = useQuery({
    queryKey: ["shop-settings"],
    queryFn: () => apiRequest<{ settings: any }>("/api/settings"),
  });

  const { data: cuttingMastersRes } = useQuery({
    queryKey: ["staff-cutting-masters"],
    queryFn: () =>
      apiRequest<{ cuttingMasters: Array<{ id: string; name: string; phone: string; specialty?: string | null }> }>(
        "/api/staff/cutting-masters"
      ),
  });
  const cuttingMasters = cuttingMastersRes?.cuttingMasters || [];

  const { data: sessionsRes } = useQuery({
    queryKey: ["staff-sessions"],
    queryFn: () => apiRequest<{ sessions: StaffSessionRow[] }>("/api/settings/sessions"),
    enabled: isOwner,
  });

  const { data: auditRes } = useQuery({
    queryKey: ["audit-logs"],
    queryFn: () => apiRequest<{ logs: any[] }>("/api/settings/audit-logs"),
    enabled: isOwner,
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
  const [monSatHours, setMonSatHours] = useState("10:00 AM - 8:30 PM");
  const [sunHours, setSunHours] = useState("11:00 AM - 5:00 PM");
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstin, setGstin] = useState("");
  const [cgstRate, setCgstRate] = useState("2.5");
  const [sgstRate, setSgstRate] = useState("2.5");
  const [maxDiscount, setMaxDiscount] = useState("15");
  const [maxRefund, setMaxRefund] = useState("1000");
  const [payModel, setPayModel] = useState("BOTH");

  // Focused Role Permissions (#1)
  const [managerCanViewReports, setManagerCanViewReports] = useState(true);
  const [managerCanDeleteOrders, setManagerCanDeleteOrders] = useState(true);
  const [tailorCanViewCustomerPhone, setTailorCanViewCustomerPhone] = useState(true);
  const [lockCompletedOrderEdits, setLockCompletedOrderEdits] = useState(false);
  const [defaultCuttingMasterId, setDefaultCuttingMasterId] = useState("");

  // Focused Public Website Controls (#2, no WhatsApp)
  const [appointmentsOpen, setAppointmentsOpen] = useState(true);
  const [showCataloguePrices, setShowCataloguePrices] = useState(true);
  const [announcementBanner, setAnnouncementBanner] = useState("");

  useEffect(() => {
    const s = settingsRes?.settings;
    if (!s) return;
    setShopName(s.shopName || "Fashion Villa");
    setBrandName(s.brandName || "StitchVilla");
    setTagline(s.tagline || "We Make According To Your Choice");
    setPhone(s.phone || "");
    setEmail(s.email || "");
    setAddress(s.address || "");
    const parsedHours = safeJsonParse<{ monSat?: string; sun?: string }>(s.hoursJson, {});
    setMonSatHours(parsedHours.monSat || "10:00 AM - 8:30 PM");
    setSunHours(parsedHours.sun || "11:00 AM - 5:00 PM");
    setGstEnabled(Boolean(s.gstEnabled));
    setGstin(s.gstin || "");
    setCgstRate(String(s.cgstRate));
    setSgstRate(String(s.sgstRate));
    setMaxDiscount(String(s.managerMaxDiscountPct));
    setMaxRefund(String(s.managerMaxRefundAmt));
    setPayModel(s.defaultPayModel || "BOTH");
    setManagerCanViewReports(s.managerCanViewReports ?? true);
    setManagerCanDeleteOrders(s.managerCanDeleteOrders ?? true);
    setTailorCanViewCustomerPhone(s.tailorCanViewCustomerPhone ?? true);
    setLockCompletedOrderEdits(Boolean(s.lockCompletedOrderEdits));
    setDefaultCuttingMasterId(s.defaultCuttingMasterId || "");
    setAppointmentsOpen(s.appointmentsOpen ?? true);
    setShowCataloguePrices(s.showCataloguePrices ?? true);
    setAnnouncementBanner(s.announcementBanner || "");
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
          hoursJson: JSON.stringify({ monSat: monSatHours.trim(), sun: sunHours.trim() }),
          gstEnabled,
          gstin,
          cgstRate: Number(cgstRate),
          sgstRate: Number(sgstRate),
          managerMaxDiscountPct: Number(maxDiscount),
          managerMaxRefundAmt: Number(maxRefund),
          defaultPayModel: payModel,
          managerCanViewReports,
          managerCanDeleteOrders,
          tailorCanViewCustomerPhone,
          lockCompletedOrderEdits,
          defaultCuttingMasterId: defaultCuttingMasterId || null,
          appointmentsOpen,
          showCataloguePrices,
          announcementBanner: announcementBanner.trim(),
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

  const revokeSessionMutation = useMutation({
    mutationFn: (targetUserId: string) =>
      apiRequest<{ message: string }>(`/api/settings/sessions/${targetUserId}/revoke`, {
        method: "POST",
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["staff-sessions"] });
      qc.invalidateQueries({ queryKey: ["audit-logs"] });
      notify(res.message);
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">{tr("settings", lang)}</h1>
          <p className="text-sm text-[#5B626E]">
            Owner controls for shop profile, staff permissions, active sessions, website controls &amp; logs
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-6"
        >
          {/* Card 1: Shop Profile, Visual Hours & GST */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Store className="h-4 w-4 text-[#1E3246]" />
                Shop Profile, Hours &amp; GST
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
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
              <div>
                <label className="mb-1 block text-xs font-medium">Mon – Sat Store Hours</label>
                <Input
                  value={monSatHours}
                  disabled={!isOwner}
                  onChange={(e) => setMonSatHours(e.target.value)}
                  placeholder="10:00 AM - 8:30 PM"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Sunday Store Hours</label>
                <Input
                  value={sunHours}
                  disabled={!isOwner}
                  onChange={(e) => setSunHours(e.target.value)}
                  placeholder="11:00 AM - 5:00 PM (or Closed)"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Default Tailor Pay Model</label>
                <Select value={payModel} disabled={!isOwner} onChange={(e) => setPayModel(e.target.value)}>
                  <option value="BOTH">Salary + Piece Rate</option>
                  <option value="SALARY">Salary Only</option>
                  <option value="PIECE_RATE">Piece Rate Only</option>
                </Select>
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
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs font-medium">Max Disc (%)</label>
                  <Input type="number" value={maxDiscount} disabled={!isOwner} onChange={(e) => setMaxDiscount(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium">Max Refund (₹)</label>
                  <Input type="number" value={maxRefund} disabled={!isOwner} onChange={(e) => setMaxRefund(e.target.value)} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Staff Permissions & Public Website Controls */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#1E3246]" />
                  Staff Access &amp; Order Permissions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="rounded-lg border border-[#DCE3EC] bg-[#F8FAFC] p-3">
                  <label className="mb-1 block text-xs font-semibold text-[#111418]">
                    Default Cutting Master (New Orders)
                  </label>
                  <Select
                    value={defaultCuttingMasterId}
                    disabled={!isOwner}
                    onChange={(e) => setDefaultCuttingMasterId(e.target.value)}
                  >
                    <option value="">All Active Cutting Masters (Shared Queue)</option>
                    {cuttingMasters.map((cm) => (
                      <option key={cm.id} value={cm.id}>
                        {cm.name}
                        {cm.specialty ? ` • ${cm.specialty}` : ` • ${cm.phone}`}
                      </option>
                    ))}
                  </Select>
                  <p className="mt-1.5 text-xs text-[#5B626E]">
                    {cuttingMasters.length === 0
                      ? "No active Cutting Master accounts found yet. Add one under Staff to pick a default."
                      : "New orders go automatically to this Cutting Master before moving to the Tailor."}
                  </p>
                </div>

                <label className="flex items-start gap-3 rounded-lg border border-[#DCE3EC] p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={managerCanViewReports}
                    disabled={!isOwner}
                    onChange={(e) => setManagerCanViewReports(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#1E3246]"
                  />
                  <div>
                    <span className="font-medium block">Managers can view Reports &amp; Revenue Exports</span>
                    <span className="text-xs text-[#5B626E]">Turn off to restrict financial overview &amp; CSV/Excel exports to Owner only.</span>
                  </div>
                </label>

                <label className="flex items-start gap-3 rounded-lg border border-[#DCE3EC] p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={managerCanDeleteOrders}
                    disabled={!isOwner}
                    onChange={(e) => setManagerCanDeleteOrders(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#1E3246]"
                  />
                  <div>
                    <span className="font-medium block">Managers can cancel or archive orders</span>
                    <span className="text-xs text-[#5B626E]">Turn off so only the Owner can cancel or archive booked orders.</span>
                  </div>
                </label>

                <label className="flex items-start gap-3 rounded-lg border border-[#DCE3EC] p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tailorCanViewCustomerPhone}
                    disabled={!isOwner}
                    onChange={(e) => setTailorCanViewCustomerPhone(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#1E3246]"
                  />
                  <div>
                    <span className="font-medium block">Tailors &amp; Cutting Masters can see customer phone numbers</span>
                    <span className="text-xs text-[#5B626E]">Turn off to hide customer mobile numbers from tailor and cutting master accounts.</span>
                  </div>
                </label>

                <label className="flex items-start gap-3 rounded-lg border border-[#DCE3EC] p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lockCompletedOrderEdits}
                    disabled={!isOwner}
                    onChange={(e) => setLockCompletedOrderEdits(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#1E3246]"
                  />
                  <div>
                    <span className="font-medium block">Lock edits once order is Ready or Delivered</span>
                    <span className="text-xs text-[#5B626E]">Only Owner can change discounts, due dates, or cancel completed orders.</span>
                  </div>
                </label>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-[#1E3246]" />
                  Public Website &amp; Booking Controls
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="rounded-lg border border-[#DCE3EC] bg-[#F8FAFC] p-3">
                  <label className="mb-1 block text-xs font-semibold text-[#111418]">
                    Default Cutting Master (New Orders)
                  </label>
                  <Select
                    value={defaultCuttingMasterId}
                    disabled={!isOwner}
                    onChange={(e) => setDefaultCuttingMasterId(e.target.value)}
                  >
                    <option value="">All Active Cutting Masters (Shared Queue)</option>
                    {cuttingMasters.map((cm) => (
                      <option key={cm.id} value={cm.id}>
                        {cm.name}
                        {cm.specialty ? ` • ${cm.specialty}` : ` • ${cm.phone}`}
                      </option>
                    ))}
                  </Select>
                  <p className="mt-1.5 text-xs text-[#5B626E]">
                    {cuttingMasters.length === 0
                      ? "No active Cutting Master accounts found yet. Add one under Staff to pick a default."
                      : "New orders go automatically to this Cutting Master before moving to the Tailor."}
                  </p>
                </div>

                <label className="flex items-start gap-3 rounded-lg border border-[#DCE3EC] p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={appointmentsOpen}
                    disabled={!isOwner}
                    onChange={(e) => setAppointmentsOpen(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#1E3246]"
                  />
                  <div>
                    <span className="font-medium block">Accept online fitting appointments</span>
                    <span className="text-xs text-[#5B626E]">Pause booking during holidays or heavy wedding rush.</span>
                  </div>
                </label>

                <label className="flex items-start gap-3 rounded-lg border border-[#DCE3EC] p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showCataloguePrices}
                    disabled={!isOwner}
                    onChange={(e) => setShowCataloguePrices(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#1E3246]"
                  />
                  <div>
                    <span className="font-medium block">Show stitching prices on public catalogue</span>
                    <span className="text-xs text-[#5B626E]">Turn off to display &ldquo;Custom Quote&rdquo; instead of fixed starting prices.</span>
                  </div>
                </label>

                <div className="pt-1">
                  <label className="mb-1 block text-xs font-medium">
                    Public Website Notice / Holiday Banner (Optional)
                  </label>
                  <Input
                    value={announcementBanner}
                    disabled={!isOwner}
                    maxLength={280}
                    onChange={(e) => setAnnouncementBanner(e.target.value)}
                    placeholder="e.g. Closed on Sunday for festival • Wedding suit slots filling fast"
                  />
                  <p className="mt-1 text-xs text-[#5B626E]">
                    Shown at the top of the public website when filled in; leave blank to hide.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {isOwner && (
            <div className="flex justify-end">
              <Button type="submit" variant="accent" loading={saveMutation.isPending} loadingText="Saving…">
                Save All Settings
              </Button>
            </div>
          )}
        </form>

        {/* Active Staff Sessions & Force Sign-Out */}
        {isOwner && (
          <Card>
            <CardHeader>
              <CardTitle>Active Staff Sessions &amp; Device Access</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {(sessionsRes?.sessions || []).map((s) => {
                const revokingThis =
                  revokeSessionMutation.isPending && revokeSessionMutation.variables === s.userId;
                return (
                  <div
                    key={s.userId}
                    className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE3EC] py-2.5 last:border-b-0 text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{s.name}</span>
                        <Badge tone="neutral">
                          {ROLE_LABELS[s.role as Role]?.[lang === "HI" ? "hi" : "en"] || s.role}
                        </Badge>
                        <Badge tone={s.activeDevices > 0 ? "info" : "neutral"}>
                          {s.activeDevices} active {s.activeDevices === 1 ? "device" : "devices"}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#5B626E]">
                        {s.phone}
                        {s.lastLoginAt ? ` • Last sign-in ${formatDate(s.lastLoginAt)}` : " • No active session"}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={s.activeDevices === 0 || revokeSessionMutation.isPending}
                      loading={revokingThis}
                      loadingText="Signing out…"
                      onClick={() => revokeSessionMutation.mutate(s.userId)}
                    >
                      <LogOut className="h-3.5 w-3.5" /> Force Logout Devices
                    </Button>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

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
