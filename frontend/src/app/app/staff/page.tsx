"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Pencil, UserPlus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { ROLE_LABELS, tr, type Role } from "@/lib/i18n";
import { formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/dialog";

export default function StaffPage() {
  const { user, lang, notify } = useAuth();
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("stitch123");
  const [role, setRole] = useState<"MANAGER" | "CUTTING_MASTER" | "TAILOR">("TAILOR");
  const [specialty, setSpecialty] = useState("");
  const [payModel, setPayModel] = useState<"SALARY" | "PIECE_RATE" | "BOTH">("BOTH");
  const [monthlySalary, setMonthlySalary] = useState("12000");
  const [defaultPieceRate, setDefaultPieceRate] = useState("350");
  const [isActive, setIsActive] = useState(true);

  const { data } = useQuery({
    queryKey: ["staff-list"],
    queryFn: () => apiRequest<{ staff: any[] }>("/api/staff"),
  });

  const openCreate = () => {
    setEditingStaff(null);
    setName("");
    setPhone("");
    setPhoneError("");
    setEmail("");
    setPassword("stitch123");
    setRole("TAILOR");
    setSpecialty("");
    setPayModel("BOTH");
    setMonthlySalary("12000");
    setDefaultPieceRate("350");
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (s: any) => {
    setEditingStaff(s);
    setName(s.name || "");
    setPhone(s.phone || "");
    setPhoneError("");
    setEmail(s.email || "");
    setPassword("");
    setRole(s.role === "MANAGER" ? "MANAGER" : s.role === "CUTTING_MASTER" ? "CUTTING_MASTER" : "TAILOR");
    setSpecialty(s.specialty || "");
    setPayModel((s.payModel as any) || "BOTH");
    setMonthlySalary(String(s.monthlySalary ?? 0));
    setDefaultPieceRate(String(s.defaultPieceRate ?? 0));
    setIsActive(Boolean(s.isActive));
    setModalOpen(true);
  };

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

  const normalizeIndianPhone = (raw: string) => {
    let digits = raw.replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
    return digits;
  };

  const saveStaff = useMutation({
    mutationFn: (cleanPhone: string) => {
      if (editingStaff) {
        return apiRequest(`/api/staff/${editingStaff.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name,
            phone: cleanPhone,
            email,
            ...(password.trim().length >= 6 ? { password: password.trim() } : {}),
            ...(editingStaff.role !== "OWNER" ? { role, isActive } : {}),
            specialty,
            payModel,
            monthlySalary: Number(monthlySalary || 0),
            defaultPieceRate: Number(defaultPieceRate || 0),
          }),
        });
      }
      return apiRequest("/api/staff", {
        method: "POST",
        body: JSON.stringify({
          name,
          phone: cleanPhone,
          email: email || undefined,
          password,
          role,
          specialty,
          payModel,
          monthlySalary: Number(monthlySalary || 0),
          defaultPieceRate: Number(defaultPieceRate || 0),
        }),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff-list"] });
      qc.invalidateQueries({ queryKey: ["staff-tailors"] });
      qc.invalidateQueries({ queryKey: ["staff-cutting-masters"] });
      qc.invalidateQueries({ queryKey: ["shop-settings"] });
      setModalOpen(false);
      notify(editingStaff ? "Staff profile updated" : "Staff account created");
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
              Individual logins, attendance, salary &amp; piece-rate compensation tracking
            </p>
          </div>
          {user?.role === "OWNER" && (
            <Button variant="accent" onClick={openCreate}>
              <UserPlus className="h-4 w-4" /> Add Staff Account
            </Button>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {(data?.staff || []).map((s) => (
            <Card key={s.id} className={!s.isActive ? "opacity-60" : ""}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-bold">{s.name}</h3>
                      <Badge tone="accent">
                        {ROLE_LABELS[s.role as Role]?.[lang === "HI" ? "hi" : "en"] || s.role}
                      </Badge>
                      {!s.isActive && <Badge tone="danger">Inactive</Badge>}
                    </div>
                    <p className="text-xs text-[#5B626E]">
                      {s.phone} {s.email ? `• ${s.email}` : ""} • {s.specialty || "General"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {user?.role === "OWNER" && (
                      <Button size="sm" variant="outline" onClick={() => openEdit(s)}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                    )}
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

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStaff ? `Edit Staff: ${editingStaff.name}` : "Create Staff Account"}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const cleanPhone = normalizeIndianPhone(phone);
            if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
              setPhoneError("Enter a valid 10-digit mobile number (e.g. 9876543210)");
              return;
            }
            setPhoneError("");
            setPhone(cleanPhone);
            saveStaff.mutate(cleanPhone);
          }}
          className="space-y-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Name *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Mobile Number (10 digits) *</label>
              <Input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phone}
                onChange={(e) => {
                  setPhoneError("");
                  setPhone(normalizeIndianPhone(e.target.value).slice(0, 10));
                }}
                placeholder="9876543210"
                required
              />
              {phoneError ? (
                <p className="mt-1 text-xs text-[#A12335]">{phoneError}</p>
              ) : (
                <p className="mt-1 text-[11px] text-[#5B626E]">Spaces or +91 are cleaned automatically</p>
              )}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">
                {editingStaff ? "Reset Password (Optional)" : "Initial Password *"}
              </label>
              <Input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required={!editingStaff}
                placeholder={editingStaff ? "Leave blank to keep existing" : ""}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {(!editingStaff || editingStaff.role !== "OWNER") && (
              <div>
                <label className="mb-1 block text-xs font-medium">Role</label>
                <Select value={role} onChange={(e) => setRole(e.target.value as any)}>
                  <option value="TAILOR">Tailor</option>
                  <option value="CUTTING_MASTER">Cutting Master</option>
                  <option value="MANAGER">Manager</option>
                </Select>
              </div>
            )}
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
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Default Piece Rate (₹)</label>
              <Input type="number" value={defaultPieceRate} onChange={(e) => setDefaultPieceRate(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Specialty</label>
              <Input value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="e.g. Blazers & Trousers" />
            </div>
          </div>
          {editingStaff && editingStaff.role !== "OWNER" && (
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 accent-[#1E3246]" />
              Account Active (can sign in)
            </label>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={saveStaff.isPending}>
              {editingStaff ? "Save Changes" : "Create Staff"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
