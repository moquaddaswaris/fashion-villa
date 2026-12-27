"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Archive, ChevronLeft, ChevronRight, Plus, Search, UserPlus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { WireframePageLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ModalDialog } from "@/components/ui/dialog";

const customerSchema = z.object({
  name: z.string().min(2, "Name required"),
  phone: z.string().min(8, "Valid mobile required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  alternatePhone: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
});

export default function CustomersPage() {
  const { lang, notify } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [openAdd, setOpenAdd] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["customers", search, page],
    queryFn: () =>
      apiRequest<{ customers: any[]; total: number; page: number; totalPages: number }>(
        `/api/customers?q=${encodeURIComponent(search)}&page=${page}&pageSize=20`
      ),
  });

  const form = useForm<z.infer<typeof customerSchema>>({
    resolver: zodResolver(customerSchema),
  });

  const createMutation = useMutation({
    mutationFn: (values: z.infer<typeof customerSchema>) =>
      apiRequest("/api/customers", { method: "POST", body: JSON.stringify(values) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customers"] });
      setOpenAdd(false);
      form.reset();
      notify("Customer registered successfully");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/customers/${id}/archive`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customers"] });
      notify("Customer archived");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">{tr("customers", lang)}</h1>
            <p className="text-sm text-[#5B626E]">
              Customer IDs, versioned measurement profiles & order history
            </p>
          </div>
          <Button variant="accent" onClick={() => setOpenAdd(true)}>
            <UserPlus className="h-4 w-4" /> Register Customer
          </Button>
        </div>

        <search className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#7E8794]" />
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, mobile, or CUS-2026-..."
              className="pl-9"
            />
          </div>
          <span className="text-xs font-medium text-[#5B626E]">
            {data?.total ?? (data?.customers || []).length} total registered customer(s)
          </span>
        </search>

        <Card>
          <CardContent className="p-0">
            <div className="table-wrapper" tabIndex={0} role="region" aria-label="Customers directory">
              <table className="text-left text-sm">
                <thead className="bg-[#F4F6F9] text-xs uppercase text-[#5B626E]">
                  <tr>
                    <th className="px-5 py-3">Customer ID</th>
                    <th className="px-5 py-3">Name & Mobile</th>
                    <th className="px-5 py-3">Address</th>
                    <th className="px-5 py-3">Measurements</th>
                    <th className="px-5 py-3">Orders</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE3EC]">
                  {isLoading ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-4 text-center">
                        <WireframePageLoader compact cards={2} />
                      </td>
                    </tr>
                  ) : (
                    (data?.customers || []).map((c) => (
                      <tr key={c.id} className="hover:bg-[#F4F6F9]/60">
                        <td className="px-5 py-3 font-semibold text-[#1E3246]">
                          <Link href={`/app/customers/${c.id}`} className="hover:underline">
                            {c.customerCode}
                          </Link>
                        </td>
                        <td className="px-5 py-3">
                          <Link href={`/app/customers/${c.id}`} className="font-semibold hover:underline">
                            {c.name}
                          </Link>
                          <p className="text-xs text-[#5B626E]">{c.phone}</p>
                        </td>
                        <td className="px-5 py-3 text-xs text-[#5B626E] max-w-xs truncate">
                          {c.address || "—"}
                        </td>
                        <td className="px-5 py-3">
                          <Badge tone="neutral">{c.measurementCount} profiles</Badge>
                        </td>
                        <td className="px-5 py-3">
                          <Badge tone="info">{c.orderCount} orders</Badge>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Link href={`/app/customers/${c.id}`}>
                              <Button variant="outline" size="sm">Open</Button>
                            </Link>
                            <Button
                              variant="ghost"
                              size="sm"
                              title="Archive customer"
                              onClick={() => archiveMutation.mutate(c.id)}
                            >
                              <Archive className="h-4 w-4 text-[#5B626E]" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {(data?.totalPages ?? 1) > 1 && (
          <div className="flex items-center justify-between pt-1">
            <p className="text-xs text-[#5B626E]">
              Page {page} of {data?.totalPages} ({data?.total} customers)
            </p>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= (data?.totalPages ?? 1)}
                onClick={() => setPage((p) => Math.min(data?.totalPages ?? 1, p + 1))}
              >
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <ModalDialog open={openAdd} onClose={() => setOpenAdd(false)} title="Register New Customer">
        <form onSubmit={form.handleSubmit((v) => createMutation.mutate(v))} className="space-y-4">
          <div>
            <label htmlFor="c-name" className="mb-1 block text-sm font-medium">Full Name *</label>
            <Input id="c-name" {...form.register("name")} placeholder="e.g. Rajesh Kulkarni" />
            {form.formState.errors.name && (
              <p className="mt-1 text-xs text-[#A12335]">{form.formState.errors.name.message}</p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="c-phone" className="mb-1 block text-sm font-medium">Mobile Number *</label>
              <Input
                id="c-phone"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                {...form.register("phone", {
                  onChange: (e) => {
                    let d = e.target.value.replace(/\D/g, "");
                    if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
                    e.target.value = d.slice(0, 10);
                  },
                })}
                placeholder="9829012345"
              />
              {form.formState.errors.phone && (
                <p className="mt-1 text-xs text-[#A12335]">{form.formState.errors.phone.message}</p>
              )}
            </div>
            <div>
              <label htmlFor="c-alt" className="mb-1 block text-sm font-medium">Email (For Order Updates)</label>
              <Input id="c-alt" type="email" {...form.register("email")} placeholder="client@example.com" />
            </div>
          </div>
          <div>
            <label htmlFor="c-addr" className="mb-1 block text-sm font-medium">Address</label>
            <Textarea id="c-addr" {...form.register("address")} placeholder="Gaya, Bihar" />
          </div>
          <div>
            <label htmlFor="c-notes" className="mb-1 block text-sm font-medium">Fit / Style Notes</label>
            <Input id="c-notes" {...form.register("notes")} placeholder="Prefers slim fit, soft collar" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpenAdd(false)}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={createMutation.isPending}>
              <Plus className="h-4 w-4" /> Save Customer
            </Button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
