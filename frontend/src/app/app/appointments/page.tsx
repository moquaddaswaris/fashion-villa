"use client";

import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, UserPlus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AppointmentsPage() {
  const { lang, notify } = useAuth();
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ["appointments-enquiries"],
    queryFn: () => apiRequest<{ appointments: any[]; enquiries: any[] }>("/api/appointments"),
  });

  const updateAppt = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiRequest(`/api/appointments/appointments/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["appointments-enquiries"] });
      notify("Appointment updated & notification queued");
    },
  });

  const updateEnq = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiRequest(`/api/appointments/enquiries/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["appointments-enquiries"] });
      notify("Enquiry status updated");
    },
  });

  const convertCustomer = useMutation({
    mutationFn: (payload: { name: string; phone: string; sourceType: string; sourceId: string }) =>
      apiRequest("/api/appointments/convert-customer", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (res: any) => {
      qc.invalidateQueries({ queryKey: ["appointments-enquiries"] });
      notify(`Customer ${res.customer.name} (${res.customer.customerCode}) linked`);
    },
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">{tr("appointments", lang)} & Enquiries</h1>
          <p className="text-sm text-[#5B626E]">
            Leads submitted from Fashion Villa’s public website appear here immediately
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Fitting Appointments</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {(data?.appointments || []).map((a) => (
                <div key={a.id} className="rounded-xl border border-[#CFD6E0] p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{a.customerName}</p>
                      <p className="text-xs text-[#5B626E]">
                        {a.phone} • {a.serviceType} • {a.preferredDate} ({a.preferredSlot})
                      </p>
                    </div>
                    <Badge tone={a.status === "CONFIRMED" ? "success" : "accent"}>{a.status}</Badge>
                  </div>
                  {a.notes && <p className="text-xs text-[#353C47]">{a.notes}</p>}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {a.status === "PENDING" && (
                      <Button size="sm" variant="accent" onClick={() => updateAppt.mutate({ id: a.id, status: "CONFIRMED" })}>
                        <Check className="h-3.5 w-3.5" /> Confirm Slot
                      </Button>
                    )}
                    {!a.linkedCustomerId && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          convertCustomer.mutate({
                            name: a.customerName,
                            phone: a.phone,
                            sourceType: "APPOINTMENT",
                            sourceId: a.id,
                          })
                        }
                      >
                        <UserPlus className="h-3.5 w-3.5" /> Register Customer
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Website Enquiries</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {(data?.enquiries || []).map((e) => (
                <div key={e.id} className="rounded-xl border border-[#CFD6E0] p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{e.subject}</p>
                      <p className="text-xs text-[#5B626E]">{e.name} • {e.phone}</p>
                    </div>
                    <Badge tone={e.status === "NEW" ? "accent" : "success"}>{e.status}</Badge>
                  </div>
                  <p className="text-sm text-[#353C47]">{e.message}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {e.status === "NEW" && (
                      <Button size="sm" variant="outline" onClick={() => updateEnq.mutate({ id: e.id, status: "RESOLVED" })}>
                        Mark Resolved
                      </Button>
                    )}
                    {!e.linkedCustomerId && (
                      <Button
                        size="sm"
                        variant="accent"
                        onClick={() =>
                          convertCustomer.mutate({
                            name: e.name,
                            phone: e.phone,
                            sourceType: "ENQUIRY",
                            sourceId: e.id,
                          })
                        }
                      >
                        <UserPlus className="h-3.5 w-3.5" /> Convert to Customer
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
