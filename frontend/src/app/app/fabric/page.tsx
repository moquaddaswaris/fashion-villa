"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Plus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FashionVillaLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/dialog";

export default function FabricLedgerPage() {
  const { user, lang, notify } = useAuth();
  const qc = useQueryClient();
  const [editItem, setEditItem] = useState<any>(null);
  const [used, setUsed] = useState("0");
  const [returned, setReturned] = useState("0");
  const [wasted, setWasted] = useState("0");

  const [addOpen, setAddOpen] = useState(false);
  const [orderId, setOrderId] = useState("");
  const [fabricType, setFabricType] = useState("");
  const [color, setColor] = useState("");
  const [metersReceived, setMetersReceived] = useState("3.0");
  const [conditionNotes, setConditionNotes] = useState("");
  const [ack, setAck] = useState(true);
  const [photo, setPhoto] = useState<File | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["fabric-records"],
    queryFn: () => apiRequest<{ fabrics: any[] }>("/api/fabric"),
  });

  const { data: ordersRes } = useQuery({
    queryKey: ["orders-for-fabric"],
    queryFn: () => apiRequest<{ orders: any[] }>("/api/orders"),
    enabled: user?.role !== "TAILOR",
  });

  const updateUsage = useMutation({
    mutationFn: () =>
      apiRequest(`/api/fabric/${editItem.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          metersUsed: Number(used),
          metersReturned: Number(returned),
          metersWasted: Number(wasted),
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fabric-records"] });
      setEditItem(null);
      notify("Fabric custody usage updated");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  const addFabric = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append("orderId", orderId);
      fd.append("fabricType", fabricType);
      fd.append("color", color);
      fd.append("metersReceived", metersReceived);
      fd.append("conditionNotes", conditionNotes);
      fd.append("customerAcknowledged", String(ack));
      if (photo) fd.append("photo", photo);
      return apiRequest("/api/fabric", { method: "POST", body: fd });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["fabric-records"] });
      setAddOpen(false);
      setFabricType("");
      setColor("");
      setPhoto(null);
      notify("Fabric custody logged");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">{tr("fabric", lang)}</h1>
            <p className="text-sm text-[#5B626E]">
              Customer-supplied cloth intake, photo proof, metres used/returned & acknowledgement
            </p>
          </div>
          {user?.role !== "TAILOR" && (
            <Button
              variant="accent"
              onClick={() => {
                if (!orderId && ordersRes?.orders?.[0]) setOrderId(ordersRes.orders[0].id);
                setAddOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> Log Fabric Intake
            </Button>
          )}
        </div>

        <Card>
          <CardContent className="p-0">
            <div className="table-wrapper" tabIndex={0} role="region" aria-label="Fabric custody ledger">
              <table className="text-left text-sm">
                <thead className="bg-[#F4F6F9] text-xs uppercase text-[#5B626E]">
                  <tr>
                    <th className="px-5 py-3">Order & Customer</th>
                    <th className="px-5 py-3">Fabric & Colour</th>
                    <th className="px-5 py-3">Received</th>
                    <th className="px-5 py-3">Used / Ret / Waste</th>
                    <th className="px-5 py-3">Acknowledgement</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE3EC]">
                  {isLoading ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-4 text-center">
                        <FashionVillaLoader compact label="Loading fabric ledger…" />
                      </td>
                    </tr>
                  ) : (
                    (data?.fabrics || []).map((f) => (
                      <tr key={f.id}>
                        <td className="px-5 py-3">
                          <Link href={`/app/orders/${f.orderId}`} className="font-semibold text-[#1E3246] hover:underline">
                            {f.orderNumber}
                          </Link>
                          <p className="text-xs text-[#5B626E]">{f.customerName}</p>
                        </td>
                        <td className="px-5 py-3">
                          <p className="font-medium">{f.color} {f.fabricType}</p>
                          {f.conditionNotes && <p className="text-xs text-[#5B626E]">{f.conditionNotes}</p>}
                          {f.photoUrl && (
                            <a href={f.photoUrl} target="_blank" rel="noreferrer" className="text-xs text-[#1E3246] underline">
                              View Photo
                            </a>
                          )}
                        </td>
                        <td className="px-5 py-3 font-semibold">{f.metersReceived}m</td>
                        <td className="px-5 py-3 text-xs">
                          Used {f.metersUsed}m • Ret {f.metersReturned}m • Waste {f.metersWasted}m
                        </td>
                        <td className="px-5 py-3">
                          {f.customerAcknowledged ? (
                            <Badge tone="success">
                              <CheckCircle2 className="h-3 w-3" /> {f.acknowledgedByName || "Confirmed"}
                            </Badge>
                          ) : (
                            <Badge tone="accent">Pending</Badge>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right">
                          {user?.role !== "TAILOR" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setEditItem(f);
                                setUsed(String(f.metersUsed));
                                setReturned(String(f.metersReturned));
                                setWasted(String(f.metersWasted));
                              }}
                            >
                              Update Metres
                            </Button>
                          )}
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

      <ModalDialog open={!!editItem} onClose={() => setEditItem(null)} title="Update Fabric Usage">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateUsage.mutate();
          }}
          className="space-y-4"
        >
          <p className="text-sm text-[#5B626E]">
            Total received: <strong>{editItem?.metersReceived}m</strong>
          </p>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Used (m)</label>
              <Input type="number" step="0.05" min={0} value={used} onChange={(e) => setUsed(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Returned (m)</label>
              <Input type="number" step="0.05" min={0} value={returned} onChange={(e) => setReturned(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Wasted (m)</label>
              <Input type="number" step="0.05" min={0} value={wasted} onChange={(e) => setWasted(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditItem(null)}>Cancel</Button>
            <Button type="submit" variant="accent">Save Reconciliation</Button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog open={addOpen} onClose={() => setAddOpen(false)} title="Log Fabric Custody Intake">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addFabric.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-medium">Order *</label>
            <Select value={orderId} onChange={(e) => setOrderId(e.target.value)} required>
              {(ordersRes?.orders || []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.orderNumber} — {o.customer.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Fabric Type *</label>
              <Input value={fabricType} onChange={(e) => setFabricType(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Colour *</label>
              <Input value={color} onChange={(e) => setColor(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Metres *</label>
              <Input type="number" step="0.05" value={metersReceived} onChange={(e) => setMetersReceived(e.target.value)} required />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Condition Notes</label>
            <Input value={conditionNotes} onChange={(e) => setConditionNotes(e.target.value)} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Fabric Photo (Cloudinary / Local)</label>
            <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)} className="text-sm" />
          </div>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="h-4 w-4 accent-[#1E3246]" />
            Customer acknowledged fabric intake
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent">Save Fabric Record</Button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
