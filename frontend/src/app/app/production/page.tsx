"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { WireframePageLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { GARMENT_STAGES, STAGE_LABELS, getStageActionLabel, tr, type GarmentStage } from "@/lib/i18n";
import { formatDate, safeJsonParse } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/dialog";

export default function ProductionBoardPage() {
  const { user, lang, notify } = useAuth();
  const qc = useQueryClient();
  const [stageFilter, setStageFilter] = useState("");
  const [delayedOnly, setDelayedOnly] = useState(false);
  const [dueTodayOnly, setDueTodayOnly] = useState(false);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const st = sp.get("stage");
    if (st) setStageFilter(st);
    if (sp.get("delayed") === "true") setDelayedOnly(true);
  }, []);
  const [reworkModal, setReworkModal] = useState<{ id: string; toStage: string } | null>(null);
  const [reworkReason, setReworkReason] = useState("");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["garments", user?.id, stageFilter, delayedOnly],
    queryFn: () =>
      apiRequest<{ garments: any[] }>(
        `/api/garments?stage=${encodeURIComponent(stageFilter)}&delayed=${delayedOnly}`
      ),
    enabled: Boolean(user),
  });

  const stageMutation = useMutation({
    mutationFn: ({ id, toStage, reason }: { id: string; toStage: string; reason?: string }) =>
      apiRequest(`/api/garments/${id}/stage`, {
        method: "PATCH",
        body: JSON.stringify({ toStage, reworkReason: reason || null }),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["garments"] });
      setReworkModal(null);
      setReworkReason("");
      notify("Production stage updated");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  const todayKey = new Date().toISOString().slice(0, 10);
  const allGarments = data?.garments || [];
  const overdueCount = allGarments.filter((g) => g.isDelayed && g.stage !== "READY").length;
  const dueTodayCount = allGarments.filter(
    (g) => !g.isDelayed && g.stage !== "READY" && g.stage !== "DELIVERED" && g.dueDate?.slice(0, 10) === todayKey
  ).length;
  const visibleGarments = dueTodayOnly
    ? allGarments.filter((g) => g.dueDate?.slice(0, 10) === todayKey && g.stage !== "DELIVERED")
    : allGarments;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">{tr("production", lang)}</h1>
            <p className="text-sm text-[#5B626E]">
              5-stage stitching tracker • Rework requires a reason • Late work is flagged
            </p>
            {!isLoading && (
              <div className="mt-2 flex flex-wrap gap-2">
                <Badge tone={dueTodayCount > 0 ? "accent" : "neutral"}>
                  Due Today: {dueTodayCount}
                </Badge>
                <Badge tone={overdueCount > 0 ? "danger" : "neutral"}>
                  Overdue: {overdueCount}
                </Badge>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 rounded-lg border border-[#CFD6E0] bg-white px-3 py-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={dueTodayOnly}
                onChange={(e) => setDueTodayOnly(e.target.checked)}
                className="h-4 w-4 accent-[#1E3246]"
              />
              Due Today
            </label>
            <label className="inline-flex items-center gap-2 rounded-lg border border-[#CFD6E0] bg-white px-3 py-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={delayedOnly}
                onChange={(e) => setDelayedOnly(e.target.checked)}
                className="h-4 w-4 accent-[#B91C1C]"
              />
              Delayed Only
            </label>
            <Select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="w-52">
              <option value="">All Stages</option>
              {GARMENT_STAGES.map((st) => (
                <option key={st} value={st}>
                  {STAGE_LABELS[st][lang === "HI" ? "hi" : "en"]}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {isLoading ? (
          <WireframePageLoader cards={4} compact />
        ) : isError ? (
          <Card>
            <CardContent className="py-10 text-center space-y-3">
              <p className="text-sm font-medium text-[#A12335]">
                {(error as Error)?.message || "Could not load stitching work."}
              </p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {visibleGarments.map((g) => {
              const idx = GARMENT_STAGES.indexOf(g.stage);
              const maxNext =
                user?.role === "CUTTING_MASTER"
                  ? 2
                  : user?.role === "TAILOR"
                  ? GARMENT_STAGES.length - 2
                  : GARMENT_STAGES.length - 1;
              const nextStage = idx >= 0 && idx < maxNext ? GARMENT_STAGES[idx + 1] : null;
              const prevStage = idx > 0 ? GARMENT_STAGES[idx - 1] : null;

              const snap = safeJsonParse<any>(g.measurementSnapshotJson, {});
              const isDueToday =
                !g.isDelayed &&
                g.stage !== "READY" &&
                g.stage !== "DELIVERED" &&
                g.dueDate?.slice(0, 10) === todayKey;

              return (
                <Card key={g.id} className={g.isDelayed ? "border-[#A12335]/60" : isDueToday ? "border-[#B45309]/50" : ""}>
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/app/orders/${g.order.id}`}
                            className="text-xs font-bold text-[#1E3246] hover:underline"
                          >
                            {g.garmentCode}
                          </Link>
                          {snap.clothMeters != null && (
                            <Badge tone="neutral">{snap.clothMeters}m cloth</Badge>
                          )}
                          {isDueToday && <Badge tone="accent">Due Today</Badge>}
                          {g.isDelayed && (
                            <Badge tone="danger">
                              <AlertTriangle className="h-3 w-3" /> {tr("delayed", lang)}
                            </Badge>
                          )}
                          {g.reworkCount > 0 && <Badge tone="accent">Rework ×{g.reworkCount}</Badge>}
                        </div>
                        <h3 className="mt-1 text-base font-bold">{g.title}</h3>
                        <p className="text-xs text-[#5B626E]">
                          {g.order.customerName} • Tailor: {g.assignedTailor?.name || "Unassigned"} • Due{" "}
                          {formatDate(g.dueDate)}
                        </p>
                      </div>
                      <Badge tone={g.stage === "READY" || g.stage === "DELIVERED" ? "success" : "info"}>
                        {STAGE_LABELS[g.stage as GarmentStage]?.[lang === "HI" ? "hi" : "en"] || g.stage}
                      </Badge>
                    </div>

                    {g.issueNote && (
                      <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <strong>Issue:</strong> {g.issueNote}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      {nextStage && (() => {
                        const isUpdatingThis =
                          stageMutation.isPending && stageMutation.variables?.id === g.id;
                        return (
                          <Button
                            variant="accent"
                            size="sm"
                            disabled={stageMutation.isPending}
                            loading={isUpdatingThis}
                            loadingText="Updating…"
                            onClick={() => stageMutation.mutate({ id: g.id, toStage: nextStage })}
                          >
                            {getStageActionLabel(nextStage, user?.role, lang)}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        );
                      })()}
                      {prevStage && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setReworkModal({ id: g.id, toStage: prevStage })}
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
        )}
      </div>

      <ModalDialog open={!!reworkModal} onClose={() => setReworkModal(null)} title="Log Rework Reason">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (reworkModal) {
              stageMutation.mutate({
                id: reworkModal.id,
                toStage: reworkModal.toStage,
                reason: reworkReason,
              });
            }
          }}
          className="space-y-4"
        >
          <Input
            value={reworkReason}
            onChange={(e) => setReworkReason(e.target.value)}
            placeholder="Describe what needs alteration or re-stitching…"
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReworkModal(null)}>Cancel</Button>
            <Button type="submit" variant="destructive" loading={stageMutation.isPending} loadingText="Saving…">
              Confirm Rework
            </Button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
