"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, BookOpen, MapPin, Phone, Plus, Search } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatINR } from "@/lib/utils";
import { useAuth } from "@/components/providers";
import { CuttingTableIllustration, FashionVillaEmblem } from "@/components/brand-elements";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";

const appointmentSchema = z.object({
  customerName: z.string().min(2, "Enter your full name"),
  phone: z.string().min(8, "Enter a valid mobile number"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  preferredDate: z.string().min(4, "Select a preferred date"),
  preferredSlot: z.string().min(2),
  serviceType: z.string().min(2),
  notes: z.string().optional(),
});

const enquirySchema = z.object({
  name: z.string().min(2, "Enter your name"),
  phone: z.string().min(8, "Enter a valid mobile number"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  subject: z.string().min(3, "Enter a subject"),
  message: z.string().min(6, "Share details about your fabric or requirement"),
});

export default function PublicHomePage() {
  const router = useRouter();
  const { notify } = useAuth();
  const [trackCode, setTrackCode] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [apptReceipt, setApptReceipt] = useState<string | null>(null);
  const [enqSuccess, setEnqSuccess] = useState(false);

  const { data } = useQuery({
    queryKey: ["public-info"],
    queryFn: () => apiRequest<{ shop: any; services: any[] }>("/api/public/info"),
  });

  const { data: catalogueRes } = useQuery({
    queryKey: ["public-catalogue", catFilter],
    queryFn: () =>
      apiRequest<{ items: any[] }>(
        `/api/public/catalogue${catFilter ? `?category=${encodeURIComponent(catFilter)}` : ""}`
      ),
  });

  const apptForm = useForm<z.infer<typeof appointmentSchema>>({
    resolver: zodResolver(appointmentSchema),
    defaultValues: {
      preferredSlot: "11:30 AM - 12:30 PM",
      serviceType: "SUIT",
      preferredDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    },
  });

  const enqForm = useForm<z.infer<typeof enquirySchema>>({
    resolver: zodResolver(enquirySchema),
  });

  const onBookAppointment = apptForm.handleSubmit(async (values) => {
    try {
      await apiRequest("/api/public/appointments", {
        method: "POST",
        body: JSON.stringify(values),
      });
      setApptReceipt(
        `Thank you, ${values.customerName}. Our master tailor is ready for your ${values.serviceType} session on ${values.preferredDate} (${values.preferredSlot}).`
      );
      notify("Measurement slot reserved in StitchVilla!");
    } catch (err: any) {
      notify(err.message, "error");
    }
  });

  const onSendEnquiry = enqForm.handleSubmit(async (values) => {
    try {
      await apiRequest("/api/public/enquiries", {
        method: "POST",
        body: JSON.stringify(values),
      });
      setEnqSuccess(true);
      enqForm.reset();
      notify("Enquiry sent to Fashion Villa desk!");
    } catch (err: any) {
      notify(err.message, "error");
    }
  });

  const shop = data?.shop;

  return (
    <div className="min-h-screen text-[#111418]">
      {/* 1. MINIMALIST COMPACT STICKY NAVIGATION */}
      <header className="sticky top-0 z-50 bg-[#F4F6F9]/95 backdrop-blur-md border-b border-dashed border-[#CBD4E0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group focus:outline-none" aria-label="Fashion Villa Home">
            <FashionVillaEmblem className="h-9 w-auto transition-transform duration-300 group-hover:scale-105" />
            <div className="leading-tight">
              <span className="block font-semibold tracking-[0.22em] text-sm sm:text-base text-[#111418] uppercase whitespace-nowrap">
                Fashion Villa
              </span>
              <span className="font-mono-tech block text-[9px] tracking-[0.12em] text-[#5B626E] uppercase">
                We Make According To Your Choice
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5B626E]">
            <a href="#services" className="hover:text-[#111418] transition-colors">Services</a>
            <a href="#catalogue" className="hover:text-[#111418] transition-colors">Catalogue</a>
            <a href="#craft" className="hover:text-[#111418] transition-colors">The Craft</a>
            <a href="#enquiry" className="hover:text-[#111418] transition-colors">Enquiry</a>
            <Link href="/login" className="hover:text-[#111418] transition-colors">Staff Portal</Link>
            <a
              href="#booking"
              className="px-4 py-2 rounded-full bg-[#111418] text-white text-xs tracking-wider uppercase hover:bg-[#1E3246] shadow-md shadow-[#111418]/20 transition-colors"
            >
              Book Fitting
            </a>
          </nav>

          <div className="flex md:hidden items-center gap-2">
            <Link href="/login" className="px-3 py-1.5 rounded-full border border-dashed border-[#9BA6B5] bg-white text-xs font-medium">
              Staff
            </Link>
            <a href="#booking" className="px-3.5 py-2 rounded-full bg-[#111418] text-white text-xs tracking-wider uppercase">
              Book
            </a>
          </div>
        </div>
        <div className="ruler-divider" />
      </header>

      <main>
        {/* 2. HERO SECTION */}
        <section className="relative overflow-hidden pt-10 pb-16 sm:pt-16 sm:pb-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              {/* Left Editorial Copy */}
              <div className="lg:col-span-6 space-y-6">
                <h1 className="font-display text-5xl sm:text-6xl lg:text-[64px] font-semibold leading-[1.06] tracking-tight text-[#111418]">
                  Precision Cut.
                  <br />
                  <span className="italic font-normal text-[#35506B]">Timeless Fit.</span>
                </h1>

                <p className="text-base sm:text-lg text-[#5B626E] leading-relaxed max-w-xl">
                  Bring your prized fabric to <strong className="font-medium text-[#111418]">Fashion Villa</strong>.
                  Every garment begins with chalk, precision scales, and an unhurried eye for proportion—backed by{" "}
                  <strong className="font-medium text-[#111418]">StitchVilla</strong> for zero-dispute fabric custody and live workshop tracking.
                </p>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <a
                    href="#booking"
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#111418] text-white text-sm font-medium tracking-wide hover:bg-[#1E3246] transition-all shadow-lg shadow-[#111418]/25"
                  >
                    <span>Book a Fitting</span>
                    <ArrowRight className="w-4 h-4" />
                  </a>
                  <a
                    href="#services"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white border border-dashed border-[#9BA6B5] text-[#111418] text-sm font-medium hover:border-[#111418] shadow-sm transition-colors"
                  >
                    Explore Services
                  </a>
                </div>

                {/* Live QR Order Tracker */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (trackCode.trim()) router.push(`/track/${trackCode.trim().toUpperCase()}`);
                  }}
                  className="flex max-w-md flex-col gap-2 pt-2 sm:flex-row"
                >
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#7E8794]" />
                    <Input
                      value={trackCode}
                      onChange={(e) => setTrackCode(e.target.value)}
                      placeholder="Track order (e.g. FV-2026-0001)"
                      aria-label="Track order number"
                      className="pl-10 bg-white shadow-xs"
                    />
                  </div>
                  <Button type="submit" variant="accent">
                    Track <ArrowRight className="h-4 w-4" />
                  </Button>
                </form>

                {/* Tailor Specs Bar */}
                <div className="pt-6 border-t border-dashed border-[#CBD4E0] grid grid-cols-3 gap-4 max-w-md">
                  <div>
                    <p className="font-mono-tech text-[11px] text-[#5B626E] uppercase">Accuracy</p>
                    <p className="font-display text-2xl font-semibold text-[#111418]">0.125 in</p>
                  </div>
                  <div>
                    <p className="font-mono-tech text-[11px] text-[#5B626E] uppercase">Turnaround</p>
                    <p className="font-display text-2xl font-semibold text-[#111418]">5–7 Days</p>
                  </div>
                  <div>
                    <p className="font-mono-tech text-[11px] text-[#5B626E] uppercase">Custody</p>
                    <p className="font-display text-2xl font-semibold text-[#A12335]">5-Stage</p>
                  </div>
                </div>
              </div>

              {/* Right Master Cutting Table Vector Illustration */}
              <div className="lg:col-span-6">
                <div className="relative rounded-3xl p-5 sm:p-8 stitch-card">
                  <div className="flex items-center justify-between text-[11px] font-mono-tech text-[#5B626E] mb-2">
                    <span>FIG 01. MASTER CUTTING TABLE</span>
                    <span className="px-2.5 py-0.5 rounded bg-[#F2CC38]/40 text-[#111418] font-bold">
                      60 IN / 152 CM
                    </span>
                  </div>
                  <CuttingTableIllustration />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Ruler Divider */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="ruler-divider" />
        </div>

        {/* 3. BESPOKE SERVICES SECTION */}
        <section id="services" className="py-16 sm:py-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
              <div>
                <span className="font-mono-tech text-xs uppercase tracking-widest text-[#A12335] block mb-2">
                  01 &mdash; SARTORIAL SERVICES
                </span>
                <h2 className="font-display text-3xl sm:text-5xl font-semibold text-[#111418]">
                  Tailored to Your Measure
                </h2>
              </div>
              <p className="text-sm text-[#5B626E] max-w-md">
                Bring your own cloth—every garment is drafted from scratch using versioned profiles and locked snapshots.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Card 1: Hanger */}
              <div className="rounded-2xl p-6 stitch-card flex flex-col justify-between">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-[#F4F6F9] border border-dashed border-[#9BA6B5] flex items-center justify-center mb-6 text-[#111418]">
                    <svg className="w-7 h-7" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <path
                        d="M18 11c0-2.5 3.5-3 3.5-0.5 0 1.5-3.5 2.2-3.5 4.2L5 23.5c-1.2.8-.6 2.5.8 2.5h24.4c1.4 0 2-1.7.8-2.5L18 14.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-[#111418] mb-2">
                    Bespoke Suits &amp; Blazers
                  </h3>
                  <p className="text-sm text-[#5B626E] leading-relaxed">
                    Full-canvas and half-canvas structured jackets, pleated trousers, and three-piece ensembles cut for effortless drape.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-dashed border-[#CFD6E0] flex items-center justify-between text-xs font-mono-tech text-[#5B626E]">
                  <span>FROM ₹4,500</span>
                  <span className="text-[#A12335]">&rarr;</span>
                </div>
              </div>

              {/* Card 2: Shears */}
              <div className="rounded-2xl p-6 stitch-card flex flex-col justify-between">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-[#F4F6F9] border border-dashed border-[#9BA6B5] flex items-center justify-center mb-6 text-[#111418]">
                    <svg className="w-7 h-7" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <circle cx="9.5" cy="11.5" r="4" />
                      <circle cx="9.5" cy="24.5" r="4" />
                      <path d="M13 13.5L30 24M13 22.5L30 12" strokeLinecap="round" />
                      <circle cx="19.5" cy="18" r="1.6" fill="#A12335" stroke="none" />
                    </svg>
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-[#111418] mb-2">
                    Ethnic Kurtas &amp; Sherwanis
                  </h3>
                  <p className="text-sm text-[#5B626E] leading-relaxed">
                    Festive kurtas, bandhgalas, sherwanis, and waistcoats finished with crisp mandarin collars and clean piping.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-dashed border-[#CFD6E0] flex items-center justify-between text-xs font-mono-tech text-[#5B626E]">
                  <span>FROM ₹1,100</span>
                  <span className="text-[#A12335]">&rarr;</span>
                </div>
              </div>

              {/* Card 3: Measuring Tape */}
              <div className="rounded-2xl p-6 stitch-card flex flex-col justify-between">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-[#F4F6F9] border border-dashed border-[#9BA6B5] flex items-center justify-center mb-6 text-[#111418]">
                    <svg className="w-7 h-7" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <path d="M6 22c0-6 5-10 12-10s12 4 12 10-5 6-12 6H6v-6z" fill="#F2CC38" fillOpacity="0.45" />
                      <line x1="11" y1="28" x2="11" y2="24" />
                      <line x1="16" y1="28" x2="16" y2="23" />
                      <line x1="21" y1="28" x2="21" y2="24" />
                      <line x1="26" y1="28" x2="26" y2="23" />
                    </svg>
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-[#111418] mb-2">
                    Precision Alterations
                  </h3>
                  <p className="text-sm text-[#5B626E] leading-relaxed">
                    Shoulder tapering, sleeve pitching, trouser hemming, and complete silhouette restyling preserving original seam integrity.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-dashed border-[#CFD6E0] flex items-center justify-between text-xs font-mono-tech text-[#5B626E]">
                  <span>TRIAL FITTING</span>
                  <span className="text-[#A12335]">&rarr;</span>
                </div>
              </div>

              {/* Card 4: Thread Spool */}
              <div className="rounded-2xl p-6 stitch-card flex flex-col justify-between">
                <div>
                  <div className="w-12 h-12 rounded-xl bg-[#F4F6F9] border border-dashed border-[#9BA6B5] flex items-center justify-center mb-6 text-[#111418]">
                    <svg className="w-7 h-7" viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <rect x="10" y="7" width="16" height="3" rx="1" />
                      <rect x="10" y="26" width="16" height="3" rx="1" />
                      <rect x="12" y="10" width="12" height="16" fill="#35506B" fillOpacity="0.25" />
                      <line x1="12" y1="14" x2="24" y2="14" />
                      <line x1="12" y1="18" x2="24" y2="18" />
                      <line x1="12" y1="22" x2="24" y2="22" />
                    </svg>
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-[#111418] mb-2">
                    Shirts &amp; Fabric Custody
                  </h3>
                  <p className="text-sm text-[#5B626E] leading-relaxed">
                    Crisp cotton &amp; linen shirts with acknowledged metre-by-metre custody logs so every scrap of cloth is accounted for.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-dashed border-[#CFD6E0] flex items-center justify-between text-xs font-mono-tech text-[#5B626E]">
                  <span>FROM ₹850</span>
                  <span className="text-[#A12335]">&rarr;</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3B. BESPOKE CATALOGUE / LOOKBOOK SECTION */}
        <section id="catalogue" className="pb-16 sm:pb-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
              <div>
                <span className="font-mono-tech text-xs uppercase tracking-widest text-[#A12335] block mb-2">
                  02 &mdash; STYLE CATALOGUE
                </span>
                <h2 className="font-display text-3xl sm:text-5xl font-semibold text-[#111418]">
                  Signature Stitch Catalogue
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { key: "", label: "All" },
                  { key: "SHIRT", label: "Shirts" },
                  { key: "TROUSERS", label: "Pants" },
                  { key: "BLAZER", label: "Blazers" },
                  { key: "SUIT", label: "Suits" },
                  { key: "KURTA", label: "Kurtas" },
                ].map((tab) => (
                  <button
                    key={tab.key || "ALL"}
                    type="button"
                    onClick={() => setCatFilter(tab.key)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                      catFilter === tab.key
                        ? "bg-[#111418] text-white shadow-md shadow-[#111418]/20"
                        : "border border-dashed border-[#9BA6B5] bg-white text-[#5B626E] hover:border-[#111418] hover:text-[#111418]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
                <Link
                  href="/app/catalogue"
                  className="ml-1 inline-flex items-center gap-1 rounded-full border border-dashed border-[#35506B] bg-[#E8F0F8] px-3.5 py-1.5 text-xs font-semibold text-[#1E3246] hover:bg-[#DCE7F3]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Catalogue
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {(catalogueRes?.items || []).map((item) => (
                <div key={item.id} className="rounded-2xl overflow-hidden stitch-card flex flex-col justify-between">
                  <div>
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-48 w-full object-cover border-b border-dashed border-[#CFD6E0]"
                      />
                    ) : (
                      <div className="h-40 bg-[#F4F6F9] border-b border-dashed border-[#CFD6E0] flex flex-col items-center justify-center gap-2 text-[#5B626E]">
                        <BookOpen className="h-7 w-7 text-[#35506B]" />
                        <span className="font-mono-tech text-[10px] uppercase tracking-widest">
                          {item.category} PATTERN
                        </span>
                      </div>
                    )}
                    <div className="p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tech text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#EEF2F6] text-[#1E3246] font-bold">
                          {item.category}
                        </span>
                        <span className="font-mono-tech text-xs font-bold text-[#111418]">
                          From {formatINR(item.startingPrice)}
                        </span>
                      </div>
                      <h3 className="font-display text-2xl font-semibold text-[#111418] leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#5B626E] leading-relaxed">{item.description}</p>
                      {item.fabricSuggestion && (
                        <p className="font-mono-tech text-[11px] text-[#35506B] pt-1">
                          Cloth: {item.fabricSuggestion}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="px-5 pb-5 pt-3 border-t border-dashed border-[#E1E7EF] flex items-center justify-between">
                    <span className="font-mono-tech text-[11px] text-[#5B626E]">
                      {item.turnaroundDays} DAYS
                    </span>
                    <a
                      href="#booking"
                      onClick={() => apptForm.setValue("serviceType", item.category)}
                      className="text-xs font-semibold text-[#A12335] hover:underline"
                    >
                      Book This Style &rarr;
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. THE ATELIER PROCESS (THREAD STEPPER) */}
        <section id="craft" className="py-16 bg-white border-y border-dashed border-[#CFD6E0]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <span className="font-mono-tech text-xs uppercase tracking-widest text-[#A12335] block mb-2">
                02 &mdash; THE ATELIER PROCESS
              </span>
              <h2 className="font-display text-3xl sm:text-5xl font-semibold text-[#111418]">
                From Inch Tape to Final Stitch
              </h2>
            </div>

            <div className="relative grid grid-cols-1 md:grid-cols-3 gap-10">
              <div className="hidden md:block absolute top-8 left-[16%] right-[16%] border-t-2 border-dashed border-[#9BA6B5] z-0" />

              <div className="relative z-10 flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-full bg-[#F4F6F9] border-2 border-dashed border-[#111418] flex items-center justify-center font-mono-tech text-sm font-bold text-[#111418] shadow-md shadow-[#111418]/15 mb-5">
                  01
                </div>
                <h3 className="font-display text-2xl font-semibold text-[#111418] mb-2">Measure &amp; Log Fabric</h3>
                <p className="text-sm text-[#5B626E] max-w-xs leading-relaxed">
                  We record versioned measurements and log your supplied fabric metres with photo proof and customer acknowledgement.
                </p>
              </div>

              <div className="relative z-10 flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-full bg-[#F2CC38]/45 border-2 border-dashed border-[#111418] flex items-center justify-center font-mono-tech text-sm font-bold text-[#111418] shadow-md shadow-[#111418]/15 mb-5">
                  02
                </div>
                <h3 className="font-display text-2xl font-semibold text-[#111418] mb-2">Draft &amp; Shear Cut</h3>
                <p className="text-sm text-[#5B626E] max-w-xs leading-relaxed">
                  Using L-squares and French curves, our master cutter chalks your locked snapshot and assigns your garment to a specialist tailor.
                </p>
              </div>

              <div className="relative z-10 flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-full bg-[#F4F6F9] border-2 border-dashed border-[#111418] flex items-center justify-center font-mono-tech text-sm font-bold text-[#111418] shadow-md shadow-[#111418]/15 mb-5">
                  03
                </div>
                <h3 className="font-display text-2xl font-semibold text-[#111418] mb-2">Trial &amp; Final Hang</h3>
                <p className="text-sm text-[#5B626E] max-w-xs leading-relaxed">
                  Trial fitting and quality inspection ensure razor-sharp balance before QR-tracked ready alerts and handover.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. ATELIER TOOLS SHOWCASE STRIP */}
        <section id="tools" className="py-12">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-white rounded-2xl p-6 sm:p-8 stitch-card flex flex-wrap items-center justify-around gap-6 text-center">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-[#111418]" />
                <span className="font-mono-tech text-xs tracking-wider uppercase text-[#111418]">Forged Carbon Shears</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-[#35506B]" />
                <span className="font-mono-tech text-xs tracking-wider uppercase text-[#111418]">Precision L-Scales</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-[#F2CC38] border border-[#111418]/40" />
                <span className="font-mono-tech text-xs tracking-wider uppercase text-[#111418]">60&quot; Fiberglass Inch Tapes</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-[#A12335]" />
                <span className="font-mono-tech text-xs tracking-wider uppercase text-[#111418]">French Armhole Curves</span>
              </div>
            </div>
          </div>
        </section>

        {/* 6. PRIVATE CONSULTATION BOOKING & ENQUIRY */}
        <section id="booking" className="py-12 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-12">
            {/* Appointment Booking Card */}
            <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-10 stitch-card">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 mb-7 border-b border-dashed border-[#CFD6E0]">
                <div>
                  <span className="font-mono-tech text-xs uppercase tracking-widest text-[#A12335]">
                    03 &mdash; PRIVATE CONSULTATION
                  </span>
                  <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#111418] mt-1">
                    Schedule Your Fitting
                  </h2>
                </div>
                <div className="font-mono-tech text-[11px] text-[#5B626E] bg-[#F4F6F9] px-3 py-2 rounded-lg border border-dashed border-[#CBD4E0]">
                  MON – SAT &bull; 10 AM – 8:30 PM
                </div>
              </div>

              {apptReceipt ? (
                <div className="p-5 rounded-2xl bg-[#F4F6F9] border border-dashed border-[#111418] text-sm text-[#111418] flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 w-6 h-6 rounded-full bg-[#F2CC38] text-[#111418] font-bold text-xs flex items-center justify-center shrink-0">
                      &#10003;
                    </span>
                    <div>
                      <p className="font-semibold">Measurement Slot Reserved</p>
                      <p className="text-xs text-[#5B626E] mt-1">{apptReceipt}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setApptReceipt(null);
                      apptForm.reset();
                    }}
                    className="font-mono-tech text-xs underline text-[#5B626E] hover:text-[#111418] cursor-pointer"
                  >
                    Book Another
                  </button>
                </div>
              ) : (
                <form onSubmit={onBookAppointment} className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="clientName" className="block font-mono-tech text-xs uppercase text-[#5B626E] mb-1.5">
                      Full Name *
                    </label>
                    <Input id="clientName" {...apptForm.register("customerName")} placeholder="e.g. Aarav Sharma" />
                    {apptForm.formState.errors.customerName && (
                      <p className="mt-1 text-xs text-[#A12335]">{apptForm.formState.errors.customerName.message}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="clientPhone" className="block font-mono-tech text-xs uppercase text-[#5B626E] mb-1.5">
                      Mobile Number *
                    </label>
                    <Input id="clientPhone" type="tel" {...apptForm.register("phone")} placeholder="+91 98765 43210" />
                    {apptForm.formState.errors.phone && (
                      <p className="mt-1 text-xs text-[#A12335]">{apptForm.formState.errors.phone.message}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="clientEmail" className="block font-mono-tech text-xs uppercase text-[#5B626E] mb-1.5">
                      Email (For Confirmation)
                    </label>
                    <Input id="clientEmail" type="email" {...apptForm.register("email")} placeholder="you@example.com" />
                  </div>
                  <div>
                    <label htmlFor="garmentType" className="block font-mono-tech text-xs uppercase text-[#5B626E] mb-1.5">
                      Garment Type
                    </label>
                    <Select id="garmentType" {...apptForm.register("serviceType")}>
                      <option value="SUIT">Bespoke 2-Piece / 3-Piece Suit</option>
                      <option value="BLAZER">Tailored Blazer / Sport Coat</option>
                      <option value="SHIRT">Custom Formal Shirts</option>
                      <option value="TROUSERS">Tailored Trousers / Pants</option>
                      <option value="KURTA">Ethnic Kurta / Sherwani</option>
                    </Select>
                  </div>
                  <div>
                    <label htmlFor="fittingDate" className="block font-mono-tech text-xs uppercase text-[#5B626E] mb-1.5">
                      Preferred Date
                    </label>
                    <Input id="fittingDate" type="date" {...apptForm.register("preferredDate")} />
                  </div>
                  <div>
                    <label htmlFor="fittingSlot" className="block font-mono-tech text-xs uppercase text-[#5B626E] mb-1.5">
                      Time Slot
                    </label>
                    <Select id="fittingSlot" {...apptForm.register("preferredSlot")}>
                      <option value="10:30 AM - 11:30 AM">10:30 AM - 11:30 AM</option>
                      <option value="11:30 AM - 12:30 PM">11:30 AM - 12:30 PM</option>
                      <option value="02:00 PM - 03:30 PM">02:00 PM - 03:30 PM</option>
                      <option value="04:00 PM - 05:30 PM">04:00 PM - 05:30 PM</option>
                      <option value="06:00 PM - 07:30 PM">06:00 PM - 07:30 PM</option>
                    </Select>
                  </div>
                  <div>
                    <label htmlFor="fittingNotes" className="block font-mono-tech text-xs uppercase text-[#5B626E] mb-1.5">
                      Fabric Notes
                    </label>
                    <Input id="fittingNotes" {...apptForm.register("notes")} placeholder="e.g. Bringing 3.5m wool suiting" />
                  </div>

                  <div className="sm:col-span-2 pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-xs text-[#5B626E]">
                      Sent straight to Fashion Villa’s reception desk.
                    </p>
                    <Button type="submit" disabled={apptForm.formState.isSubmitting}>
                      {apptForm.formState.isSubmitting ? "Reserving…" : "Confirm Appointment"}
                    </Button>
                  </div>
                </form>
              )}
            </div>

            {/* Enquiry Form Card */}
            <div id="enquiry" className="lg:col-span-5 bg-white rounded-3xl p-6 sm:p-8 stitch-card flex flex-col justify-between">
              <div>
                <div className="pb-5 mb-6 border-b border-dashed border-[#CFD6E0]">
                  <span className="font-mono-tech text-xs uppercase tracking-widest text-[#35506B]">
                    04 &mdash; ATELIER DESK
                  </span>
                  <h2 className="font-display text-3xl font-semibold text-[#111418] mt-1">
                    Quick Enquiry
                  </h2>
                </div>

                {enqSuccess ? (
                  <div className="rounded-2xl border border-dashed border-[#111418] bg-[#F4F6F9] p-5 text-sm">
                    <p className="font-semibold">Enquiry logged at Fashion Villa!</p>
                    <p className="mt-1 text-xs text-[#5B626E]">Our manager will reach out shortly.</p>
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => setEnqSuccess(false)}>
                      Send Another
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={onSendEnquiry} className="space-y-4">
                    <div>
                      <label htmlFor="enq-name" className="block font-mono-tech text-xs uppercase text-[#5B626E] mb-1">
                        Your Name *
                      </label>
                      <Input id="enq-name" {...enqForm.register("name")} placeholder="Vikram Singh" />
                    </div>
                    <div>
                      <label htmlFor="enq-phone" className="block font-mono-tech text-xs uppercase text-[#5B626E] mb-1">
                        Phone *
                      </label>
                      <Input id="enq-phone" type="tel" {...enqForm.register("phone")} placeholder="9829011223" />
                    </div>
                    <div>
                      <label htmlFor="enq-sub" className="block font-mono-tech text-xs uppercase text-[#5B626E] mb-1">
                        Subject *
                      </label>
                      <Input id="enq-sub" {...enqForm.register("subject")} placeholder="Wedding group kurtas" />
                    </div>
                    <div>
                      <label htmlFor="enq-msg" className="block font-mono-tech text-xs uppercase text-[#5B626E] mb-1">
                        Message *
                      </label>
                      <Textarea id="enq-msg" {...enqForm.register("message")} placeholder="Share garment count & event date…" />
                    </div>
                    <Button type="submit" variant="accent" className="w-full" disabled={enqForm.formState.isSubmitting}>
                      Send Enquiry
                    </Button>
                  </form>
                )}
              </div>

              <div className="mt-6 pt-5 border-t border-dashed border-[#CFD6E0] space-y-2 text-xs text-[#5B626E]">
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#A12335]" />
                  <span>{shop?.address || "14 Heritage Market, Civil Lines, Jaipur"}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-[#35506B]" />
                  <span>{shop?.phone || "+91 98765 43210"}</span>
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 7. MINIMALIST FOOTER WITH FV EMBLEM & RULER DIVIDER */}
      <footer className="bg-white border-t border-dashed border-[#CFD6E0]">
        <div className="ruler-divider" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <FashionVillaEmblem className="h-9 w-auto" />
            <div>
              <p className="font-semibold tracking-[0.22em] text-sm uppercase text-[#111418]">
                {shop?.shopName || "Fashion Villa"}
              </p>
              <p className="font-mono-tech text-[10px] tracking-[0.14em] uppercase text-[#5B626E]">
                We Make According To Your Choice &bull; Powered by StitchVilla
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-1">
            <p className="font-mono-tech text-xs text-[#5B626E] text-center sm:text-right">
              &copy; {new Date().getFullYear()} FASHION VILLA &bull; OWNERS: AZMAT SHAH WARSI &amp; MOQUADDAS TANWEER WARIS
            </p>
            <Link href="/login" className="font-mono-tech text-[11px] uppercase tracking-wider text-[#35506B] hover:text-[#111418] underline">
              StitchVilla Staff Sign In &rarr;
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
