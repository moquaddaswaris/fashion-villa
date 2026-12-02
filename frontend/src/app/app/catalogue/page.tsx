"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, BookOpen, Plus, Star } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useAuth } from "@/components/providers";
import { apiRequest } from "@/lib/api";
import { tr } from "@/lib/i18n";
import { formatINR } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ModalDialog } from "@/components/ui/dialog";

export default function CatalogueManagerPage() {
  const { lang, notify } = useAuth();
  const qc = useQueryClient();

  const [openAdd, setOpenAdd] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("SUIT");
  const [description, setDescription] = useState("");
  const [fabricSuggestion, setFabricSuggestion] = useState("");
  const [startingPrice, setStartingPrice] = useState("1500");
  const [turnaroundDays, setTurnaroundDays] = useState("6");
  const [isFeatured, setIsFeatured] = useState(true);
  const [image, setImage] = useState<File | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["staff-catalogue"],
    queryFn: () => apiRequest<{ items: any[] }>("/api/catalogue"),
  });

  const createMutation = useMutation({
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
      return apiRequest("/api/catalogue", { method: "POST", body: fd });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff-catalogue"] });
      qc.invalidateQueries({ queryKey: ["public-catalogue"] });
      setOpenAdd(false);
      setTitle("");
      setDescription("");
      setFabricSuggestion("");
      setImage(null);
      notify("Catalogue style published to Fashion Villa website!");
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
              Add bespoke garment styles &amp; lookbook entries shown directly on Fashion Villa’s public site
            </p>
          </div>
          <Button onClick={() => setOpenAdd(true)}>
            <Plus className="h-4 w-4" /> Add Catalogue Style
          </Button>
        </div>

        {isLoading ? (
          <p className="text-sm text-[#5B626E]">Loading catalogue…</p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {(data?.items || []).map((item) => (
              <Card key={item.id} className="overflow-hidden flex flex-col justify-between">
                <div>
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.title} className="h-48 w-full object-cover border-b border-dashed border-[#CFD6E0]" />
                  ) : (
                    <div className="flex h-36 items-center justify-center border-b border-dashed border-[#CFD6E0] bg-[#F4F6F9]">
                      <BookOpen className="h-8 w-8 text-[#9BA6B5]" />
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
                  <Button
                    size="sm"
                    variant={item.isFeatured ? "accent" : "outline"}
                    onClick={() => toggleFeatured.mutate({ id: item.id, next: !item.isFeatured })}
                  >
                    <Star className="h-3.5 w-3.5" /> {item.isFeatured ? "Featured" : "Standard"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => archiveMutation.mutate(item.id)} title="Archive">
                    <Archive className="h-4 w-4 text-[#A12335]" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <ModalDialog open={openAdd} onClose={() => setOpenAdd(false)} title="Add New Catalogue Style">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="font-mono-tech mb-1 block text-xs uppercase text-[#5B626E]">Style Title *</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Double-Breasted Chalk Stripe Suit" required />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="font-mono-tech mb-1 block text-xs uppercase text-[#5B626E]">Category</label>
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="SUIT">Suit / Blazer</option>
                <option value="BLOUSE">Bridal Blouse</option>
                <option value="LEHENGA">Lehenga</option>
                <option value="KURTA">Kurta / Ethnic</option>
                <option value="SHIRT">Shirt</option>
                <option value="SALWAR">Salwar Suit</option>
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
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Lapel style, silhouette, stitching details…" required />
          </div>
          <div>
            <label className="font-mono-tech mb-1 block text-xs uppercase text-[#5B626E]">Recommended Customer Fabric</label>
            <Input value={fabricSuggestion} onChange={(e) => setFabricSuggestion(e.target.value)} placeholder="e.g. 3.5m Italian Merino Wool" />
          </div>
          <div>
            <label className="font-mono-tech mb-1 block text-xs uppercase text-[#5B626E]">Lookbook Photo</label>
            <input type="file" accept="image/*" onChange={(e) => setImage(e.target.files?.[0] || null)} className="text-sm" />
          </div>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="h-4 w-4 accent-[#1E3246]" />
            Feature on top of Public Catalogue
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpenAdd(false)}>Cancel</Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Publishing…" : "Publish to Catalogue"}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </AppShell>
  );
}
