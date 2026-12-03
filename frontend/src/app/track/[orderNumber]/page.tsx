"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatDate, formatINR } from "@/lib/utils";
import { FashionVillaEmblem, FashionVillaLoader } from "@/components/brand-elements";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export default function TrackOrderPage() {
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = decodeURIComponent(params.orderNumber || "").toUpperCase();
  const [phoneLast4, setPhoneLast4] = useState("");
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiRequest(
        `/api/public/track/${encodeURIComponent(orderNumber)}?phoneLast4=${encodeURIComponent(phoneLast4.trim())}`
      );
      setResult(data);
    } catch (err: any) {
      setError(err.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-[#F4F6F9]/95 border-b border-dashed border-[#CBD4E0]">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <FashionVillaEmblem className="h-9 w-auto" />
            <div className="leading-tight">
              <span className="block font-semibold tracking-[0.22em] text-sm uppercase whitespace-nowrap">
                Fashion Villa
              </span>
              <span className="font-mono-tech block text-[9px] tracking-[0.12em] text-[#5B626E] uppercase">
                We Make According To Your Choice
              </span>
            </div>
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-mono-tech uppercase text-[#5B626E] hover:text-[#111418]">
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </Link>
        </div>
        <div className="ruler-divider" />
      </header>

      <main className="flex-1 px-4 py-12">
        <div className="mx-auto max-w-2xl">
          <Card>
            <CardContent className="p-6 sm:p-8 space-y-6">
              <div>
                <span className="font-mono-tech text-[11px] uppercase tracking-widest text-[#A12335]">
                  QR LIVE ORDER TRACKER
                </span>
                <h1 className="font-display mt-1 text-3xl font-bold">Order {orderNumber}</h1>
                <p className="text-sm text-[#5B626E]">Fashion Villa • StitchVilla 5-Stage Workshop Status</p>
              </div>

              <form onSubmit={lookup} className="flex flex-col gap-3 sm:flex-row">
                <div className="flex-1">
                  <label htmlFor="last4" className="font-mono-tech mb-1 block text-[11px] uppercase text-[#5B626E]">
                    Last 4 digits of registered mobile
                  </label>
                  <Input
                    id="last4"
                    value={phoneLast4}
                    onChange={(e) => setPhoneLast4(e.target.value)}
                    maxLength={4}
                    inputMode="numeric"
                    placeholder="e.g. 1223"
                    required
                  />
                </div>
                <div className="flex items-end">
                  <Button type="submit" disabled={loading} className="w-full sm:w-auto">
                    {loading ? "Checking…" : "View Status"}
                  </Button>
                </div>
              </form>

              {loading && <FashionVillaLoader compact label="Checking order status…" />}

              {error && (
                <p className="rounded-xl border border-dashed border-[#A12335] bg-[#FBECEF] p-3 text-sm text-[#9E2133]">
                  {error}
                </p>
              )}

              {result && (
                <div className="space-y-4 border-t border-dashed border-[#CFD6E0] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm text-[#5B626E]">
                        Customer: <strong className="text-[#111418]">{result.customerName}</strong>
                      </p>
                      <p className="text-sm text-[#5B626E]">
                        Due Date: <strong className="text-[#111418]">{formatDate(result.dueDate)}</strong>
                      </p>
                    </div>
                    <Badge tone={result.status === "READY" || result.status === "DELIVERED" ? "success" : "info"}>
                      {result.status}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-3 rounded-xl border border-dashed border-[#CFD6E0] bg-[#F4F6F9] p-4 text-center text-sm">
                    <div>
                      <p className="font-mono-tech text-[11px] uppercase text-[#5B626E]">Total</p>
                      <p className="font-bold">{formatINR(result.totalAmount)}</p>
                    </div>
                    <div>
                      <p className="font-mono-tech text-[11px] uppercase text-[#5B626E]">Paid</p>
                      <p className="font-bold text-[#145A3E]">{formatINR(result.netPaid)}</p>
                    </div>
                    <div>
                      <p className="font-mono-tech text-[11px] uppercase text-[#5B626E]">Balance</p>
                      <p className="font-bold text-[#A12335]">{formatINR(result.balanceDue)}</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {result.garments.map((g: any) => (
                      <div key={g.garmentCode} className="rounded-xl border border-dashed border-[#CFD6E0] p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold">{g.title}</p>
                            <p className="font-mono-tech text-xs text-[#5B626E]">
                              {g.garmentCode} • {g.garmentType}
                            </p>
                          </div>
                          <Badge tone={g.stage === "READY" || g.stage === "DELIVERED" ? "success" : "info"}>
                            {g.stage === "READY" || g.stage === "DELIVERED" ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <Clock className="h-3.5 w-3.5" />
                            )}
                            {g.stageLabel?.en || g.stage}
                          </Badge>
                        </div>
                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E5EBF2]">
                          <div
                            className="h-full rounded-full bg-[#1E3246] transition-all"
                            style={{ width: `${Math.min(100, ((g.stageLabel?.order || 1) / 10) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
