"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, UserPlus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/dialog";

export default function StaffPage() {
  const { user, lang, notify } = useAuth();
  const qc = useQueryClient();
  const [openAdd, setOpenAdd] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("stitch123");
  const [role, setRole] = useState<"TAILOR" | "MANAGER">("TAILOR");
  const [specialty, setSpecialty] = useState("");
  const [payModel, setPayModel] = useState<"SALARY" | "PIECE_RATE" | "BOTH">("BOTH");
  const [monthlySalary, setMonthlySalary] = useState("12000");
  const [defaultPieceRate, setDefaultPieceRate] = useState("350");

  const { data } = useQuery({
    queryKey: ["staff-list"],
    queryFn: () => apiRequest<{ staff: any[] }>("/api/staff"),
  });

  const markAttendance = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiRequest(`/api/staff/${id}/attendance`, {
        method: "POST",
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff-list"] });
      notify("Attendance recorded");
    },
  });

  const createStaff = useMutation({
    mutationFn: () =>
      apiRequest("/api/staff", {
        method: "POST",
        body: JSON.stringify({
          name,
          phone,
          password,
          role,
          specialty,
          payModel,
          monthlySalary: Number(monthlySalary || 0),
          defaultPieceRate: Number(defaultPieceRate || 0),
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff-list"] });
      setOpenAdd(false);
      setName("");
      setPhone("");
      notify("Staff account created");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">{tr("staff", lang)}</h1>
            <p className="text-sm text-[#5B626E]">
              Individual logins, attendance, salary & piece-rate compensation tracking
            </p>
          </div>
          {user?.role === "OWNER" && (
            <Button variant="accent" onClick={() => setOpenAdd(true)}>
              <UserPlus className="h-4 w-4" /> Add Staff Account
            </Button>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {(data?.staff || []).map((s) => (
            <Card key={s.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-bold">{s.name}</h3>
                      <Badge tone="accent">{s.role}</Badge>
                    </div>
                    <p className="text-xs text-[#5B626E]">
                      {s.phone} • {s.specialty || "General"}
                    </p>
                  </div>
                  {s.todayAttendance ? (
                    <Badge tone="success">
                      <CheckCircle2 className="h-3 w-3" /> {s.todayAttendance.status}
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => markAttendance.mutate({ id: s.id, status: "PRESENT" })}
                    >
                      Mark Present
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#F4F6F9] p-3 text-center text-xs">
                  <div>
                    <p className="text-[#5B626E]">Pay Model</p>
                    <p className="font-bold">{s.payModel}</p>
                  </div>
                  <div>
                    <p className="text-[#5B626E]">Base Salary</p>
                    <p className="font-bold">{formatINR(s.monthlySalary)}</p>
                  </div>
                  <div>
                    <p className="text-[#5B626E]">Piece Earned</p>
                    <p className="font-bold text-[#145A3E]">{formatINR(s.stats.pieceEarnings)}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-[#5B626E]">
                  <span>Active tasks: <strong>{s.stats.activeTasks}</strong></span>
                  <span>Completed: <strong>{s.stats.completedTasks}</strong></span>
                  <span>Reworks: <strong>{s.stats.totalReworks}</strong></span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <ModalDialog open={openAdd} onClose={() => setOpenAdd(false)} title="Create Staff Account">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createStaff.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Name *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Phone *</label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} required />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Role</label>
              <Select value={role} onChange={(e) => setRole(e.target.value as any)}>
                <option value="TAILOR">Tailor</option>
                <option value="MANAGER">Manager / Receptionist</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Initial Password</label>
              <Input value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Pay Model</label>
              <Select value={payModel} onChange={(e) => setPayModel(e.target.value as any)}>
                <option value="BOTH">Salary + Piece Rate</option>
                <option value="SALARY">Salary Only</option>
                <option value="PIECE_RATE">Piece Rate Only</option>
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Monthly Salary (₹)</label>
              <Input type="number" value={monthlySalary} onChange={(e) => setMonthlySalary(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Default Piece Rate (₹)</label>
              <Input type="number" value={defaultPieceRate} onChange={(e) => setDefaultPieceRate(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Specialty</label>
            <Input value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="e.g. Shirts & Sherwanis" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOpenAdd(false)}>Cancel</Button>
            <Button type="submit" variant="accent">Create Staff</Button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
