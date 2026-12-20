"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, BookOpen, Pencil, Plus, Star } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { FashionVillaLoader } from "@/components/brand-elements";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/dialog";

const CATEGORY_OPTIONS = [
  { value: "SHIRT", label: "Shirt" },
  { value: "TROUSERS", label: "Trouser / Pant" },
  { value: "BLAZER", label: "Blazer / Coat" },
  { value: "SUIT", label: "2-Piece / 3-Piece Suit" },
  { value: "SAFARI", label: "Safari Suit" },
  { value: "KURTA", label: "Kurta / Bandhgala" },
  { value: "PYJAMA", label: "Pyjama" },
  { value: "OTHER", label: "Other / Waistcoat" },
];

export default function CatalogueManagerPage() {
  const { lang, notify } = useAuth();
  const qc = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("SHIRT");
  const [description, setDescription] = useState("");
  const [fabricSuggestion, setFabricSuggestion] = useState("");
  const [startingPrice, setStartingPrice] = useState("1200");
  const [turnaroundDays, setTurnaroundDays] = useState("5");
  const [isFeatured, setIsFeatured] = useState(true);
  const [image, setImage] = useState<File | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["staff-catalogue"],
    queryFn: () => apiRequest<{ items: any[] }>("/api/catalogue"),
  });

  const openCreate = () => {
    setEditingId(null);
    setTitle("");
    setCategory("SHIRT");
    setDescription("");
    setFabricSuggestion("");
    setStartingPrice("1200");
    setTurnaroundDays("5");
    setIsFeatured(true);
    setImage(null);
    setModalOpen(true);
  };

  const openEdit = (item: any) => {
    setEditingId(item.id);
    setTitle(item.title || "");
    setCategory(item.category || "SHIRT");
    setDescription(item.description || "");
    setFabricSuggestion(item.fabricSuggestion || "");
    setStartingPrice(String(item.startingPrice ?? 1200));
    setTurnaroundDays(String(item.turnaroundDays ?? 5));
    setIsFeatured(Boolean(item.isFeatured));
    setImage(null);
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append("title", title);
      fd.append("category", category);
      fd.append("description", description);
      fd.append("fabricSuggestion", fabricSuggestion);
      fd.append("startingPrice", startingPrice);
      fd.append("turnaroundDays", turnaroundDays);
      fd.append("isFeatured", String(isFeatured));
      if (image) fd.append("image", image);
      if (editingId) {
        return apiRequest(`/api/catalogue/${editingId}`, { method: "PUT", body: fd });
      }
      return apiRequest("/api/catalogue", { method: "POST", body: fd });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff-catalogue"] });
      qc.invalidateQueries({ queryKey: ["public-catalogue"] });
      setModalOpen(false);
      notify(editingId ? "Catalogue style updated!" : "Catalogue style published to Fashion Villa!");
    },
    onError: (err: Error) => notify(err.message, "error"),
  });

  const toggleFeatured = useMutation({
    mutationFn: ({ id, next }: { id: string; next: boolean }) =>
      apiRequest(`/api/catalogue/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ isFeatured: next }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff-catalogue"] });
      qc.invalidateQueries({ queryKey: ["public-catalogue"] });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/catalogue/${id}/archive`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff-catalogue"] });
      qc.invalidateQueries({ queryKey: ["public-catalogue"] });
      notify("Catalogue item archived");
    },
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold">{tr("catalogue", lang)}</h1>
            <p className="text-sm text-[#5B626E]">
              Manage shirts, pants, blazers, suits &amp; ethnic lookbook styles shown on the public website
            </p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Catalogue Style
          </Button>
        </div>

        {isLoading ? (
          <FashionVillaLoader label="Loading catalogue…" />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(data?.items || []).map((item) => (
              <Card key={item.id} className="overflow-hidden flex flex-col justify-between">
                <div>
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-48 w-full object-cover border-b border-dashed border-[#CFD6E0]"
                    />
                  ) : (
                    <div className="flex h-36 flex-col items-center justify-center gap-1.5 border-b border-dashed border-[#CFD6E0] bg-[#F4F6F9]">
                      <BookOpen className="h-7 w-7 text-[#35506B]" />
                      <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[#5B626E]">
                        {item.category}
                      </span>
                    </div>
                  )}
                  <div className="p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="info">{item.category}</Badge>
                      <span className="font-mono-tech text-xs font-bold text-[#111418]">
                        From {formatINR(item.startingPrice)}
                      </span>
                    </div>
                    <h3 className="font-display text-2xl font-semibold text-[#111418]">{item.title}</h3>
                    <p className="text-xs text-[#5B626E] leading-relaxed">{item.description}</p>
                    {item.fabricSuggestion && (
                      <p className="font-mono-tech text-[11px] text-[#35506B]">
                        Cloth: {item.fabricSuggestion}
                      </p>
                    )}
                  </div>
                </div>

                <CardContent className="pt-0 flex items-center justify-between gap-2 border-t border-dashed border-[#E1E7EF] mt-2 pt-3">
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant={item.isFeatured ? "accent" : "outline"}
                      onClick={() => toggleFeatured.mutate({ id: item.id, next: !item.isFeatured })}
                    >
                      <Star className="h-3.5 w-3.5" /> {item.isFeatured ? "Featured" : "Standard"}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openEdit(item)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => archiveMutation.mutate(item.id)} title="Archive">
                    <Archive className="h-4 w-4 text-[#A12335]" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Catalogue Style" : "Add New Catalogue Style"}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="font-mono-tech mb-1 block text-xs uppercase text-[#5B626E]">Style Title *</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Double-Breasted Chalk Stripe Blazer"
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="font-mono-tech mb-1 block text-xs uppercase text-[#5B626E]">Category</label>
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="font-mono-tech mb-1 block text-xs uppercase text-[#5B626E]">Starting (₹)</label>
              <Input type="number" min={100} value={startingPrice} onChange={(e) => setStartingPrice(e.target.value)} required />
            </div>
            <div>
              <label className="font-mono-tech mb-1 block text-xs uppercase text-[#5B626E]">Days</label>
              <Input type="number" min={1} value={turnaroundDays} onChange={(e) => setTurnaroundDays(e.target.value)} required />
            </div>
          </div>
          <div>
            <label className="font-mono-tech mb-1 block text-xs uppercase text-[#5B626E]">Description *</label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Lapel style, silhouette, stitching details…"
              required
            />
          </div>
          <div>
            <label className="font-mono-tech mb-1 block text-xs uppercase text-[#5B626E]">Recommended Customer Fabric</label>
            <Input value={fabricSuggestion} onChange={(e) => setFabricSuggestion(e.target.value)} placeholder="e.g. 2.1m Wool Hopsack" />
          </div>
          <div>
            <label className="font-mono-tech mb-1 block text-xs uppercase text-[#5B626E]">
              {editingId ? "Replace Lookbook Photo (Optional)" : "Lookbook Photo"}
            </label>
            <input type="file" accept="image/*" onChange={(e) => setImage(e.target.files?.[0] || null)} className="text-sm" />
          </div>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="h-4 w-4 accent-[#1E3246]" />
            Feature on top of Public Catalogue
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "Saving…" : editingId ? "Save Changes" : "Publish to Catalogue"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
