"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, CheckCircle2, Clock, ExternalLink, MapPin, Phone, Search } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { formatINR, safeJsonParse } from "@/lib/utils";
import { useAuth } from "@/components/providers";
import { FashionVillaEmblem } from "@/components/brand-elements";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";

interface CatalogueCardItem {
  id: string;
  title: string;
  category: string;
  description: string;
  fabricSuggestion?: string | null;
  startingPrice: number;
  turnaroundDays: number;
  imageUrl?: string | null;
  isFeatured?: boolean;
  offerTag?: string;
}

const DEFAULT_CATALOGUE: CatalogueCardItem[] = [
  {
    id: "cat-suit-3pc",
    title: "3-Piece Suit",
    category: "SUIT",
    description: "Jacket, waistcoat & pant stitched to your exact fit for weddings and events.",
    fabricSuggestion: "4.25m Suit Cloth",
    startingPrice: 5800,
    turnaroundDays: 9,
    imageUrl: "/catalogue/suit-3piece.webp",
    isFeatured: true,
    offerTag: "UP TO 30% OFF COMBO",
  },
  {
    id: "cat-suit-2pc",
    title: "2-Piece Suit",
    category: "SUIT",
    description: "Classic coat & matching pant for office, parties, and formal occasions.",
    fabricSuggestion: "3.50m Suit Cloth",
    startingPrice: 4500,
    turnaroundDays: 7,
    imageUrl: "/catalogue/suit-bespoke.webp",
    isFeatured: true,
    offerTag: "POPULAR",
  },
  {
    id: "cat-blazer",
    title: "Blazer / Coat",
    category: "BLAZER",
    description: "Smart single-breasted coat made for office, casual, or festive wear.",
    fabricSuggestion: "2.10m Coat Cloth",
    startingPrice: 3200,
    turnaroundDays: 6,
    imageUrl: "/catalogue/blazer-navy.webp",
    isFeatured: true,
    offerTag: "20% OFF",
  },
  {
    id: "cat-safari",
    title: "Safari Suit",
    category: "SAFARI",
    description: "Comfortable shirt-style jacket with pocket detailing and matching pant.",
    fabricSuggestion: "3.25m Suiting Cloth",
    startingPrice: 2200,
    turnaroundDays: 5,
    imageUrl: "/catalogue/safari-suit.webp",
    isFeatured: true,
    offerTag: "CLASSIC FIT",
  },
  {
    id: "cat-trouser",
    title: "Trouser / Pant",
    category: "TROUSERS",
    description: "Neat formal or casual pant stitched for everyday comfort and clean fit.",
    fabricSuggestion: "1.30m Pant Cloth",
    startingPrice: 950,
    turnaroundDays: 4,
    imageUrl: "/catalogue/trousers-gurkha.webp",
    isFeatured: true,
    offerTag: "BEST SELLER",
  },
  {
    id: "cat-shirt",
    title: "Formal Shirt",
    category: "SHIRT",
    description: "Crisp office or daily wear shirt tailored in slim or regular fit.",
    fabricSuggestion: "2.25m Shirt Cloth",
    startingPrice: 850,
    turnaroundDays: 4,
    imageUrl: "/catalogue/shirt-formal.webp",
    isFeatured: true,
    offerTag: "50% OFF 3RD SHIRT",
  },
  {
    id: "cat-kurta",
    title: "Kurta & Bandhgala",
    category: "KURTA",
    description: "Simple, comfortable festive or everyday kurta and bandhgala set.",
    fabricSuggestion: "2.75m Kurta Cloth",
    startingPrice: 1100,
    turnaroundDays: 5,
    imageUrl: "/catalogue/kurta-bandhgala.webp",
    isFeatured: true,
    offerTag: "FESTIVE PICK",
  },
  {
    id: "cat-pyjama",
    title: "Tailored Pyjama",
    category: "PYJAMA",
    description: "Straight-fit or chooridar cotton pyjama with easy, comfortable waist fit.",
    fabricSuggestion: "2.00m Cotton Cloth",
    startingPrice: 550,
    turnaroundDays: 3,
    imageUrl: "/catalogue/pyjama-tailored.webp",
    isFeatured: true,
    offerTag: "50% OFF WITH KURTA",
  },
  {
    id: "cat-other",
    title: "Waistcoat & Other Items",
    category: "OTHER",
    description: "Nehru jacket, Modi coat, Sherwani, or custom stitching & alteration work.",
    fabricSuggestion: "1.60m Jacket / Custom Cloth",
    startingPrice: 1500,
    turnaroundDays: 5,
    imageUrl: "/catalogue/waistcoat-other.webp",
    isFeatured: true,
    offerTag: "CUSTOM ORDER",
  },
];

const SIMPLE_COPY_OVERRIDES: Record<
  string,
  { title: string; description: string; fabricSuggestion: string; imageUrl?: string; offerTag?: string }
> = {
  "egyptian giza cotton formal shirt": {
    title: "Formal Shirt",
    description: "Crisp office or daily wear shirt tailored in slim or regular fit.",
    fabricSuggestion: "2.25m Shirt Cloth",
    offerTag: "50% OFF 3RD SHIRT",
  },
  "belgian linen mandarin-collar shirt": {
    title: "Casual Stand-Collar Shirt",
    description: "Light summer shirt with simple stand collar and comfortable fit.",
    fabricSuggestion: "2.25m Cotton or Linen",
  },
  "double-pleated gurkha trousers": {
    title: "Pleated Formal Pant",
    description: "Classic pleated pant stitched for neat fall and comfortable waist fit.",
    fabricSuggestion: "1.35m Pant Cloth",
    offerTag: "POPULAR",
  },
  "tailored italian slim chino pants": {
    title: "Trouser / Pant",
    description: "Simple flat-front pant tailored for office, travel, and daily wear.",
    fabricSuggestion: "1.30m Pant Cloth",
    offerTag: "BEST SELLER",
  },
  "unstructured navy hopsack blazer": {
    title: "Blazer / Coat",
    description: "Smart single-breasted coat made for office, casual, or festive wear.",
    fabricSuggestion: "2.10m Coat Cloth",
    offerTag: "20% OFF",
  },
  "midnight peak-lapel 2-piece suit": {
    title: "2-Piece Suit",
    description: "Classic coat & matching pant for office, parties, and formal occasions.",
    fabricSuggestion: "3.50m Suit Cloth",
    offerTag: "POPULAR",
  },
  "charcoal 3-piece ceremonial suit": {
    title: "3-Piece Suit",
    description: "Jacket, waistcoat & pant stitched to your exact fit for weddings and events.",
    fabricSuggestion: "4.25m Suit Cloth",
    imageUrl: "/catalogue/suit-3piece.webp",
    offerTag: "UP TO 30% OFF COMBO",
  },
  "classic belted safari suit": {
    title: "Safari Suit",
    description: "Comfortable shirt-style jacket with pocket detailing and matching pant.",
    fabricSuggestion: "3.25m Suiting Cloth",
    offerTag: "CLASSIC FIT",
  },
  "heritage bandhgala & kurta set": {
    title: "Kurta & Bandhgala",
    description: "Simple, comfortable festive or everyday kurta and bandhgala set.",
    fabricSuggestion: "2.75m Kurta Cloth",
    offerTag: "FESTIVE PICK",
  },
  "tailored cotton pyjama": {
    title: "Tailored Pyjama",
    description: "Straight-fit or chooridar cotton pyjama with easy, comfortable waist fit.",
    fabricSuggestion: "2.00m Cotton Cloth",
    offerTag: "50% OFF WITH KURTA",
  },
  "nehru waistcoat & custom stitching": {
    title: "Waistcoat & Other Items",
    description: "Nehru jacket, Modi coat, Sherwani, or custom stitching & alteration work.",
    fabricSuggestion: "1.60m Jacket / Custom Cloth",
    offerTag: "CUSTOM ORDER",
  },
  "crisp white poplin wedding dress shirt": {
    title: "Wedding Formal Shirt",
    description: "Bright white formal shirt stitched for suits, blazers, and receptions.",
    fabricSuggestion: "2.25m Cotton Shirt Cloth",
    offerTag: "WEDDING PICK",
  },
  "royal cream jodhpuri bandhgala blazer": {
    title: "Jodhpuri Blazer",
    description: "Smart bandhgala coat tailored for weddings, receptions, and festive events.",
    fabricSuggestion: "2.25m Coat Cloth",
    offerTag: "FESTIVE PICK",
  },
};

const CLOTH_METER_GUIDE = [
  { name: "Formal Shirt", meters: "2.25 m" },
  { name: "Pant / Trouser", meters: "1.30 m" },
  { name: "Kurta + Pyjama", meters: "4.50 m" },
  { name: "Safari Suit", meters: "3.25 m" },
  { name: "Blazer / Coat", meters: "2.10 m" },
  { name: "2-Piece Suit", meters: "3.50 m" },
  { name: "3-Piece Suit", meters: "4.25 m" },
  { name: "Waistcoat", meters: "1.60 m" },
];

const FAQ_ITEMS = [
  {
    q: "Do I need to bring my own cloth for stitching?",
    a: "Yes. Simply bring your preferred shirt, pant, suiting, or ethnic fabric to our Gaya shop. You can check the Cloth Meterage Guide above to know how many metres to bring.",
  },
  {
    q: "How many days does stitching usually take?",
    a: "Shirts, Trousers, and Pyjamas take about 3–4 days. Kurtas and Safari Suits take around 5 days, Blazers 6 days, and 2-Piece or 3-Piece Suits take 7–9 days including fitting.",
  },
  {
    q: "Is a trial fitting included before delivery?",
    a: "Yes. For Blazers, 2-Piece/3-Piece Suits, Bandhgalas, and Wedding outfits we include a trial fitting check and free minor fit adjustments before final steam pressing.",
  },
  {
    q: "How can I check my order status online?",
    a: "Enter your Order ID (for example 26FV0001) in the Track Order bar at the top of this page, or scan the QR code printed on your order slip.",
  },
  {
    q: "Do you handle urgent wedding or group orders?",
    a: "Yes—book an appointment or send a Quick Enquiry with your event date and number of outfits so our master cutter can reserve priority slots.",
  },
];

const CATEGORY_TABS = [
  { key: "", label: "All Items" },
  { key: "SUIT", label: "3-Piece & 2-Piece Suits" },
  { key: "BLAZER", label: "Blazer" },
  { key: "SAFARI", label: "Safari Suit" },
  { key: "TROUSERS", label: "Trouser" },
  { key: "SHIRT", label: "Shirt" },
  { key: "KURTA", label: "Kurta" },
  { key: "PYJAMA", label: "Pyjama" },
  { key: "OTHER", label: "Other Items" },
];

const CATEGORY_DISCOUNT_PCT: Record<string, number> = {
  SUIT: 30,
  BLAZER: 25,
  SAFARI: 32,
  TROUSERS: 35,
  SHIRT: 38,
  KURTA: 30,
  PYJAMA: 40,
  OTHER: 28,
};

function getDiscountPricing(price: number, category: string, offerTag?: string) {
  const safePrice = Math.max(100, Math.round(price));
  let targetPct = CATEGORY_DISCOUNT_PCT[category.toUpperCase()] ?? 28;
  const tagPctMatch = offerTag?.match(/(\d+)\s*%/);
  if (tagPctMatch) {
    const parsed = Number(tagPctMatch[1]);
    if (parsed >= 15 && parsed <= 60) {
      targetPct = parsed;
    }
  }
  const rawMrp = safePrice / (1 - targetPct / 100);
  const roundedMrp =
    rawMrp >= 2000
      ? Math.round(rawMrp / 100) * 100 - 1
      : Math.round(rawMrp / 50) * 50 - 1;
  const mrp = Math.max(safePrice + 100, roundedMrp);
  const pctOff = Math.round(((mrp - safePrice) / mrp) * 100);
  return { price: safePrice, mrp, pctOff };
}

const CATEGORY_LABELS: Record<string, string> = {
  SUIT: "Suit",
  BLAZER: "Blazer",
  SAFARI: "Safari Suit",
  TROUSERS: "Trouser",
  SHIRT: "Shirt",
  KURTA: "Kurta",
  PYJAMA: "Pyjama",
  OTHER: "Other Item",
};

const TIME_SLOTS = [
  "10:30 AM - 11:30 AM",
  "11:30 AM - 12:30 PM",
  "02:00 PM - 03:30 PM",
  "04:00 PM - 05:30 PM",
  "06:00 PM - 07:30 PM",
];

const ENQUIRY_TOPICS = [
  "Wedding Suit Quote",
  "Bulk / Family Order",
  "Turnaround & Fitting",
  "Cloth Requirement",
];

function cleanPhoneInput(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.length > 10 && digits.startsWith("91")) {
    digits = digits.slice(2);
  }
  return digits.slice(0, 10);
}

function isValidIndianPhone(val: string) {
  let digits = val.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits);
}

const appointmentSchema = z.object({
  customerName: z.string().trim().min(2, "Enter your full name (min 2 characters)"),
  phone: z.string().trim().refine(isValidIndianPhone, "Enter a valid 10-digit Indian mobile number"),
  email: z.string().trim().email("Enter a valid email address").optional().or(z.literal("")),
  preferredDate: z.string().min(10, "Select a preferred date"),
  preferredSlot: z.string().min(2, "Select a time slot"),
  serviceType: z.string().min(2, "Select a garment type"),
  notes: z.string().trim().max(500, "Max 500 characters").optional(),
});

const enquirySchema = z.object({
  name: z.string().trim().min(2, "Enter your name"),
  phone: z.string().trim().refine(isValidIndianPhone, "Enter a valid 10-digit Indian mobile number"),
  email: z.string().trim().email("Enter a valid email address").optional().or(z.literal("")),
  subject: z.string().trim().min(3, "Enter a subject"),
  message: z.string().trim().min(6, "Share details about your fabric or requirement").max(1000, "Max 1000 characters"),
});

export default function PublicHomePage() {
  const router = useRouter();
  const { user, notify } = useAuth();
  const [trackCode, setTrackCode] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [apptReceipt, setApptReceipt] = useState<{
    referenceCode: string;
    customerName: string;
    serviceType: string;
    preferredDate: string;
    preferredSlot: string;
  } | null>(null);
  const [apptServerError, setApptServerError] = useState<string | null>(null);
  const [enqReceipt, setEnqReceipt] = useState<{ referenceCode: string; subject: string } | null>(null);
  const [enqServerError, setEnqServerError] = useState<string | null>(null);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const maxBookingIso = useMemo(() => new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10), []);

  const { data } = useQuery({
    queryKey: ["public-info"],
    queryFn: () => apiRequest<{ shop: any; services: any[] }>("/api/public/info"),
  });

  const { data: catalogueRes } = useQuery({
    queryKey: ["public-catalogue-all"],
    queryFn: () => apiRequest<{ items: CatalogueCardItem[] }>("/api/public/catalogue"),
  });

  const displayCatalogue = useMemo(() => {
    const apiItems: CatalogueCardItem[] = (catalogueRes?.items || []).map((item) => {
      const override = SIMPLE_COPY_OVERRIDES[item.title.toLowerCase()];
      return {
        ...item,
        title: override?.title || item.title,
        description: override?.description || item.description,
        fabricSuggestion: override?.fabricSuggestion || item.fabricSuggestion,
        imageUrl: override?.imageUrl || item.imageUrl,
        offerTag: override?.offerTag || item.offerTag,
      };
    });
    const seenTitles = new Set(apiItems.map((i) => i.title.toLowerCase()));
    const seenCategories = new Set(apiItems.map((i) => i.category.toUpperCase()));

    const merged: CatalogueCardItem[] = [...apiItems];
    for (const def of DEFAULT_CATALOGUE) {
      const cat = def.category.toUpperCase();
      // Keep API items and fill in any missing garment types (Safari, Pyjama, Other, 3-Piece, etc.)
      if (!seenTitles.has(def.title.toLowerCase()) && (!seenCategories.has(cat) || def.id === "cat-suit-3pc")) {
        if (def.id === "cat-suit-3pc" && apiItems.some((i) => i.title.toLowerCase().includes("3-piece"))) {
          continue;
        }
        merged.push(def);
      }
    }

    const uniqueMerged: CatalogueCardItem[] = [];
    const uniqueKeys = new Set<string>();
    for (const item of merged) {
      const key = `${item.category.toUpperCase()}::${item.title.trim().toLowerCase()}`;
      if (!uniqueKeys.has(key)) {
        uniqueKeys.add(key);
        uniqueMerged.push(item);
      }
    }

    if (!catFilter) return uniqueMerged;
    return uniqueMerged.filter((item) => item.category.toUpperCase() === catFilter);
  }, [catalogueRes?.items, catFilter]);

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
    setApptServerError(null);
    try {
      const res = await apiRequest<{
        id: string;
        referenceCode?: string;
        preferredDate?: string;
        preferredSlot?: string;
        serviceType?: string;
      }>("/api/public/appointments", {
        method: "POST",
        body: JSON.stringify(values),
      });
      setApptReceipt({
        referenceCode: res.referenceCode || `APT-${res.id.slice(0, 6).toUpperCase()}`,
        customerName: values.customerName,
        serviceType: res.serviceType || values.serviceType,
        preferredDate: res.preferredDate || values.preferredDate,
        preferredSlot: res.preferredSlot || values.preferredSlot,
      });
      notify("Fitting appointment confirmed!");
    } catch (err: any) {
      const msg = err?.message || "Could not reserve appointment.";
      setApptServerError(msg);
      notify(msg, "error");
    }
  });

  const onSendEnquiry = enqForm.handleSubmit(async (values) => {
    setEnqServerError(null);
    try {
      const res = await apiRequest<{ id: string; referenceCode?: string }>("/api/public/enquiries", {
        method: "POST",
        body: JSON.stringify(values),
      });
      setEnqReceipt({
        referenceCode: res.referenceCode || `ENQ-${res.id.slice(0, 6).toUpperCase()}`,
        subject: values.subject,
      });
      enqForm.reset();
      notify("Enquiry sent to Fashion Villa desk!");
    } catch (err: any) {
      const msg = err?.message || "Could not send enquiry.";
      setEnqServerError(msg);
      notify(msg, "error");
    }
  });

  const selectedSlot = apptForm.watch("preferredSlot");
  const enqSubjectVal = enqForm.watch("subject") || "";
  const enqMessageVal = enqForm.watch("message") || "";

  const shop = data?.shop;
  const shopHours = safeJsonParse<{ monSat?: string; sun?: string }>(shop?.hoursJson, {});
  const monSatLabel = shopHours.monSat || "10:00 AM - 8:30 PM";
  const sunLabel = shopHours.sun || "11:00 AM - 5:00 PM";
  const showCataloguePrices = shop?.showCataloguePrices !== false;
  const appointmentsOpen = shop?.appointmentsOpen !== false;
  const announcementBanner = (shop?.announcementBanner || "").trim();

  const mapServiceType = (cat: string) => {
    if (["SUIT", "BLAZER", "SHIRT", "TROUSERS", "KURTA"].includes(cat)) return cat;
    return "CUSTOM";
  };

  return (
    <div className="min-h-screen bg-white text-[#111418]">
      {/* TOP BAR */}
      <div className="bg-[#111418] text-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>
            {shop?.shopName || "Fashion Villa"} &bull; {shop?.address || "Near Tower Chauk, Sarai Road, Gaya, Bihar"}
          </span>
          <span className="text-[#D1D5DB]">Open Mon &ndash; Sat, {monSatLabel}</span>
        </div>
      </div>
      {announcementBanner && (
        <div className="bg-[#A12335] text-white text-center px-4 py-2 text-xs sm:text-sm font-medium tracking-wide">
          {announcementBanner}
        </div>
      )}

      {/* 1. CLEAN STICKY HEADER (BOMBAY SHIRT COMPANY / LOUIS PHILIPPE STYLE) */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3" aria-label="Fashion Villa Home">
            <FashionVillaEmblem className="h-9 w-auto" />
            <div className="leading-tight">
              <span className="font-display block font-semibold tracking-[0.18em] text-base text-[#111418] uppercase whitespace-nowrap">
                Fashion Villa
              </span>
              <span className="block text-[11px] text-[#6B7280] tracking-wide">
                Designer Studio
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-8 text-sm font-medium text-[#4B5563]">
            <a href="#catalogue" className="hover:text-[#111418] transition-colors">Catalogue &amp; Prices</a>
            <a href="#craft" className="hover:text-[#111418] transition-colors">How It Works</a>
            <a href="#track" className="hover:text-[#111418] transition-colors">Track Order</a>
            <a href="#enquiry" className="hover:text-[#111418] transition-colors">Contact</a>
            <Link href={user ? "/app" : "/login"} className="hover:text-[#111418] transition-colors">
              {user ? "Staff Dashboard" : "Staff Portal"}
            </Link>
            <a
              href="#booking"
              className="px-5 py-2.5 rounded-full bg-[#111418] text-white text-xs font-semibold tracking-wide hover:bg-[#1E3246] transition-colors"
            >
              Book Fitting
            </a>
          </nav>

          <div className="flex lg:hidden items-center gap-2">
            <Link
              href={user ? "/app" : "/login"}
              className="px-3 py-1.5 rounded-full border border-[#D1D5DB] bg-white text-xs font-medium text-[#111418]"
            >
              {user ? "Staff App" : "Staff"}
            </Link>
            <a
              href="#booking"
              className="px-4 py-2 rounded-full bg-[#111418] text-white text-xs font-semibold"
            >
              Book Fitting
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* 2. EDITORIAL HERO BANNER (ALIGNED ZERO-WHITESPACE SHOWCASE) */}
        <section className="bg-[#F7F7F7] border-b border-[#E5E7EB]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
            <div className="relative overflow-hidden rounded-2xl border border-[#DCE3EC] bg-white shadow-md">
              {/* Mobile / Tablet Editorial Image (Centered on Subject) */}
              <div className="lg:hidden overflow-hidden bg-[#647F8A]">
                <img
                  src="/atelier/hero-banner-v4.webp"
                  alt="Tailored navy textured blazer over cream knitwear in Fashion Villa studio portrait"
                  width={1920}
                  height={1080}
                  fetchPriority="high"
                  loading="eager"
                  className="w-full aspect-[4/3] sm:aspect-[16/10] object-cover object-[88%_4%]"
                />
              </div>

              {/* Desktop Full-Width Extended Studio Background + Left Contrast Scrim */}
              <img
                src="/atelier/hero-banner-v4.webp"
                alt="Tailored navy textured blazer in Fashion Villa studio"
                width={1920}
                height={1080}
                fetchPriority="high"
                loading="eager"
                className="pointer-events-none hidden lg:block lg:absolute lg:inset-0 h-full w-full object-cover object-[100%_0%] select-none"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none hidden lg:block lg:absolute lg:inset-0 bg-gradient-to-r from-[#132029]/90 via-[#1A2D39]/62 via-42% to-transparent"
              />

              {/* Hero Copy & Order Tracker */}
              <div className="relative z-10 flex flex-col justify-center p-5 sm:p-7 lg:w-[54%] lg:min-h-[480px] xl:min-h-[510px] lg:p-10 xl:p-12">
                <div className="w-full max-w-lg space-y-5">
                  <div className="space-y-3">
                    <h1
                      className="font-hero-title font-semibold tracking-tight text-[#111418] lg:text-white leading-[1.08]"
                      style={{ fontSize: "clamp(2rem, 1.3rem + 2.2vw, 3.15rem)" }}
                    >
                      Custom Tailored Suits, Shirts &amp; Ethnic Wear.
                    </h1>

                    <p className="text-[15px] sm:text-base font-normal text-[#4B5563] lg:text-[#E5E7EB] leading-[1.48]">
                      Bring your favourite fabric to{" "}
                      <strong className="font-semibold text-[#111418] lg:text-white">Fashion Villa</strong>.
                      From crisp formal shirts and trousers to 3-piece wedding suits, blazers, safaris, and kurtas&mdash;stitched
                      to your exact measurements.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <a
                      href="#catalogue"
                      className="inline-flex h-11 min-h-[44px] items-center justify-center gap-2 px-6 rounded-full bg-[#111418] text-white lg:bg-white lg:text-[#111418] text-sm font-semibold hover:bg-[#1E3246] lg:hover:bg-[#F3F4F6] transition-colors whitespace-nowrap"
                    >
                      <span>Explore Catalogue &amp; Prices</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </a>
                    <a
                      href="#booking"
                      className="inline-flex h-11 min-h-[44px] items-center justify-center gap-2 px-6 rounded-full bg-white border border-[#D1D5DB] text-[#111418] lg:bg-white/10 lg:border-white/35 lg:text-white lg:backdrop-blur-sm text-sm font-medium hover:border-[#111418] lg:hover:bg-white/20 transition-colors whitespace-nowrap"
                    >
                      Book Private Fitting
                    </a>
                  </div>

                  {/* Live Order Status Tracker */}
                  <div id="track" className="scroll-mt-20 pt-4 border-t border-[#E5E7EB] lg:border-white/20">
                    <p className="text-xs font-medium text-[#4B5563] lg:text-[#CBD5E1] mb-2.5">
                      Already placed an order? Check your stitching status:
                    </p>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const code = trackCode.trim().toUpperCase();
                        if (!code) {
                          notify("Enter an Order ID (for example 26FV0001)", "error");
                          return;
                        }
                        router.push(`/track/${code}`);
                      }}
                      className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
                    >
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9CA3AF]" />
                        <Input
                          value={trackCode}
                          onChange={(e) => setTrackCode(e.target.value)}
                          placeholder="Enter Order ID (e.g. 26FV0001)"
                          aria-label="Track order number"
                          className="h-11 min-h-[44px] rounded-full pl-10 pr-4 bg-white border-[#D1D5DB] lg:border-transparent text-[#111418] uppercase placeholder:normal-case"
                        />
                      </div>
                      <Button type="submit" variant="accent" className="h-11 min-h-[44px] rounded-full px-5 shrink-0">
                        Track Order <ArrowRight className="h-4 w-4" />
                      </Button>
                    </form>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. SIGNATURE CATALOGUE & STITCHING PRICES */}
        <section id="catalogue" className="scroll-mt-20 py-10 sm:py-14 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-5 mb-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#A12335] mb-1.5">
                    Tailoring Catalogue
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#111418]">
                    Stitching Rates &amp; Collections
                  </h2>
                </div>
                <p className="text-sm text-[#4B5563] max-w-md">
                  Transparent tailoring prices across suits, blazers, safaris, trousers, shirts, kurtas, pyjamas, and
                  custom garments.
                </p>
              </div>

              {/* Category Tabs */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
                <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap">
                  {CATEGORY_TABS.map((tab) => (
                    <button
                      key={tab.key || "ALL"}
                      type="button"
                      onClick={() => setCatFilter(tab.key)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-xs font-medium transition-all cursor-pointer ${
                        catFilter === tab.key
                          ? "bg-[#111418] text-white shadow-xs"
                          : "bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB] hover:text-[#111418]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <span className="shrink-0 text-xs font-medium tabular-nums text-[#6B7280]">
                  {displayCatalogue.length} {displayCatalogue.length === 1 ? "style" : "styles"}
                </span>
              </div>
            </div>

            {/* Product Grid (Compact Menswear Lookbook Cards) */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {displayCatalogue.map((item) => {
                const isHighlightTag =
                  item.offerTag &&
                  (item.offerTag.includes("OFF") || item.offerTag.includes("FESTIVE"));
                return (
                  <article
                    key={item.id}
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-[0_2px_10px_-4px_rgba(17,20,24,0.06)] transition-all duration-300 hover:-translate-y-1 hover:border-[#1E3246]/45 hover:shadow-[0_18px_36px_-14px_rgba(17,20,24,0.18)]"
                  >
                    <div className="relative aspect-square overflow-hidden bg-[#F3F4F6] border-b border-[#E5E7EB]">
                      <img
                        src={item.imageUrl || "/catalogue/suit-bespoke.webp"}
                        alt={item.title}
                        width={600}
                        height={600}
                        loading="lazy"
                        className="h-full w-full object-cover object-[50%_15%] transition-transform duration-700 group-hover:scale-[1.06]"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/30 via-black/5 to-transparent"
                      />
                      {item.offerTag && (
                        <span
                          className={`absolute left-2.5 top-2.5 rounded-md px-2 py-0.5 text-[9px] sm:text-[10px] font-bold tracking-wider uppercase text-white shadow-sm ${
                            isHighlightTag ? "bg-[#A12335]" : "bg-[#111418]/90 backdrop-blur-xs"
                          }`}
                        >
                          {item.offerTag}
                        </span>
                      )}
                      <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold text-[#111418] shadow-xs backdrop-blur-xs">
                        <Clock className="h-2.5 w-2.5 text-[#A12335]" />
                        {item.turnaroundDays} Days
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-3 sm:p-3.5">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A12335]">
                          {CATEGORY_LABELS[item.category] || item.category}
                        </p>
                        <h3 className="mt-0.5 font-display text-sm sm:text-[15px] font-semibold text-[#111418] leading-snug line-clamp-1">
                          {item.title}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-[11.5px] sm:text-xs text-[#6B7280] leading-snug">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-auto border-t border-[#ECEFF3] bg-[#FAFBFD] px-3 py-2.5 sm:px-3.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="block text-[9px] sm:text-[10px] font-medium uppercase tracking-wider text-[#6B7280]">
                          {showCataloguePrices ? "Stitching From" : "Tailoring Rate"}
                        </span>
                        {showCataloguePrices ? (() => {
                          const pricing = getDiscountPricing(item.startingPrice, item.category, item.offerTag);
                          return (
                            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0 leading-tight">
                              <span className="text-[15px] sm:text-[17px] font-bold tabular-nums text-[#111418]">
                                {formatINR(pricing.price)}
                              </span>
                              <span className="text-[11px] sm:text-xs tabular-nums text-[#7E8794] line-through">
                                {formatINR(pricing.mrp)}
                              </span>
                              <span className="text-[11px] sm:text-xs font-semibold tabular-nums text-[#15803D]">
                                {pricing.pctOff}% off
                              </span>
                            </div>
                          );
                        })() : (
                          <span className="text-sm sm:text-base font-bold text-[#111418]">Custom Quote</span>
                        )}
                      </div>
                      <a
                        href="#booking"
                        onClick={() => apptForm.setValue("serviceType", mapServiceType(item.category))}
                        className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-full bg-[#111418] px-2.5 sm:px-3 text-[11px] sm:text-xs font-semibold text-white transition-colors group-hover:bg-[#A12335]"
                      >
                        Book <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* 3A. SIMPLE CLOTH METERAGE GUIDE ("HOW MUCH CLOTH TO BRING?") */}
            <div id="cloth-guide" className="scroll-mt-20 mt-10 pt-8 border-t border-[#E5E7EB]">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#A12335]">
                    Cloth Guide
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-medium text-[#111418]">
                    How Much Cloth to Bring?
                  </h3>
                </div>
                <p className="text-xs text-[#6B7280]">
                  Standard 58&ndash;60&quot; width &bull; Add 0.25 m extra for checks, stripes, or tall fit
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                {CLOTH_METER_GUIDE.map((item) => (
                  <div
                    key={item.name}
                    className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] px-3.5 py-3 text-center"
                  >
                    <p className="text-[11px] font-medium text-[#4B5563] truncate">{item.name}</p>
                    <p className="mt-1 text-base font-semibold text-[#111418]">{item.meters}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 3B. FEATURED MENSWEAR CAMPAIGN BANNER CARD */}
        <section className="py-4 sm:py-8 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-[#A68E72] shadow-md">
              <img
                src="/atelier/banner-campaign.webp"
                alt="Fashion Villa tailored casual and formal menswear showcase"
                width={1280}
                height={720}
                loading="lazy"
                className="h-[250px] sm:h-[380px] lg:h-[430px] w-full object-cover object-[92%_12%] sm:object-right"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#876F54]/95 via-[#9A8266]/70 to-transparent sm:from-[#9F876C]/90 sm:via-[#A58D72]/45 sm:to-transparent" />

              <div className="absolute inset-y-0 left-0 flex w-[56%] sm:w-[48%] flex-col items-start justify-start pt-5 pl-4 pr-2 text-left sm:items-center sm:justify-center sm:px-8 sm:py-8 sm:text-center">
                <div className="flex items-center gap-1.5 sm:gap-2.5 mb-2 sm:mb-3">
                  <FashionVillaEmblem className="h-5 sm:h-8 w-auto" />
                  <span className="font-display text-base sm:text-3xl font-semibold text-[#111418] tracking-wide uppercase">
                    Fashion Villa
                  </span>
                </div>

                <div className="relative inline-flex items-center justify-center bg-gradient-to-r from-[#B91C1C] via-[#D61F2C] to-[#B91C1C] px-3.5 py-1 sm:px-9 sm:py-2 text-white shadow-lg shadow-[#450A0A]/25 -skew-x-6 rounded-[4px]">
                  <span className="skew-x-6 font-display text-xs sm:text-2xl lg:text-[26px] font-bold tracking-wider uppercase whitespace-nowrap">
                    UP TO 50% OFF
                  </span>
                </div>

                <p className="mt-2 sm:mt-3.5 font-display text-[10px] sm:text-lg lg:text-xl font-semibold tracking-[0.12em] sm:tracking-[0.16em] uppercase text-white drop-shadow-xs">
                  COMBO &amp; FESTIVE STITCHING
                </p>

                <a
                  href="#booking"
                  className="mt-2.5 sm:mt-4 inline-flex items-center justify-center bg-white px-4 py-1.5 sm:px-7 sm:py-2.5 text-[10px] sm:text-sm font-bold tracking-[0.12em] sm:tracking-[0.14em] uppercase text-[#C81E2B] shadow-md hover:bg-[#FAF9F6] active:scale-[0.97] transition-all rounded-sm"
                >
                  Book Now
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* 4. SIMPLE CRAFT & TAILORING PROCESS SECTION */}
        <section id="craft" className="scroll-mt-20 py-10 sm:py-14 bg-[#F7F7F7] border-y border-[#E5E7EB]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="order-2 lg:order-1 lg:col-span-6 overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white">
                <img
                  src="/atelier/master-craft.webp"
                  alt="Master cutter chalking cloth on a walnut cutting table"
                  width={1280}
                  height={720}
                  loading="lazy"
                  className="w-full aspect-[16/10] object-cover"
                />
              </div>
              <div className="order-1 lg:order-2 lg:col-span-6 space-y-5">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#A12335]">
                  Our Tailoring Process
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#111418]">
                  Simple, Transparent &amp; Made to Your Fit
                </h2>
                <p className="text-sm sm:text-base text-[#4B5563] leading-relaxed">
                  Whether it&apos;s an everyday shirt, office trousers, Safari suit, or a wedding 3-piece ensemble,
                  every garment goes through a clean three-step studio workflow.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  {/* 01. Measure */}
                  <div className="group relative overflow-hidden rounded-2xl border border-[#E5D7D9] bg-gradient-to-br from-white to-[#FDF8F9] p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#A12335]/40 hover:shadow-md">
                    <svg
                      viewBox="0 0 160 120"
                      fill="none"
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-2 -bottom-2 h-24 w-32 text-[#A12335]"
                    >
                      <circle cx="132" cy="100" r="52" fill="currentColor" fillOpacity="0.06" />
                      <circle cx="132" cy="100" r="34" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1.25" />
                      <path
                        d="M72 114H154M90 114V104M106 114V107M122 114V102M138 114V107M154 114V104"
                        stroke="currentColor"
                        strokeOpacity="0.22"
                        strokeWidth="1.25"
                      />
                    </svg>
                    <div className="relative z-10">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#A12335]">
                          01 &bull; Measure
                        </span>
                        <span className="h-1.5 w-6 rounded-full bg-[#A12335]/75" />
                      </div>
                      <p className="mt-2.5 text-sm font-semibold text-[#111418]">Cloth &amp; Sizing</p>
                      <p className="mt-1 text-xs text-[#5B626E] leading-relaxed">
                        Bring your fabric and choose collar, cuff, and fit preferences.
                      </p>
                    </div>
                  </div>

                  {/* 02. Cut & Stitch */}
                  <div className="group relative overflow-hidden rounded-2xl border border-[#D4DFEC] bg-gradient-to-br from-white to-[#F5F8FC] p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#1E3246]/45 hover:shadow-md">
                    <svg
                      viewBox="0 0 160 120"
                      fill="none"
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-2 -bottom-2 h-24 w-32 text-[#1E3246]"
                    >
                      <polygon points="160,18 160,120 74,120" fill="currentColor" fillOpacity="0.07" />
                      <polygon points="160,52 160,120 108,120" fill="currentColor" fillOpacity="0.07" />
                      <path
                        d="M66 114C92 86 118 92 148 54"
                        stroke="currentColor"
                        strokeOpacity="0.22"
                        strokeWidth="1.25"
                        strokeDasharray="4 3"
                      />
                    </svg>
                    <div className="relative z-10">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#1E3246]">
                          02 &bull; Cut &amp; Stitch
                        </span>
                        <span className="h-1.5 w-6 rounded-full bg-[#1E3246]/80" />
                      </div>
                      <p className="mt-2.5 text-sm font-semibold text-[#111418]">Master Tailoring</p>
                      <p className="mt-1 text-xs text-[#5B626E] leading-relaxed">
                        Individually cut and stitched by our dedicated specialist karigars.
                      </p>
                    </div>
                  </div>

                  {/* 03. Fit & Pick Up */}
                  <div className="group relative overflow-hidden rounded-2xl border border-[#CBE5D8] bg-gradient-to-br from-white to-[#F3FAF6] p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#145A3E]/45 hover:shadow-md">
                    <svg
                      viewBox="0 0 160 120"
                      fill="none"
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-2 -bottom-2 h-24 w-32 text-[#145A3E]"
                    >
                      <circle cx="126" cy="96" r="52" fill="currentColor" fillOpacity="0.07" />
                      <circle cx="126" cy="96" r="34" fill="currentColor" fillOpacity="0.06" />
                      <rect
                        x="94"
                        y="56"
                        width="42"
                        height="42"
                        rx="10"
                        transform="rotate(20 94 56)"
                        stroke="currentColor"
                        strokeOpacity="0.18"
                        strokeWidth="1.25"
                      />
                    </svg>
                    <div className="relative z-10">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tech text-xs font-bold uppercase tracking-wider text-[#145A3E]">
                          03 &bull; Fit &amp; Pick Up
                        </span>
                        <span className="h-1.5 w-6 rounded-full bg-[#145A3E]/80" />
                      </div>
                      <p className="mt-2.5 text-sm font-semibold text-[#111418]">Trial &amp; Delivery</p>
                      <p className="mt-1 text-xs text-[#5B626E] leading-relaxed">
                        Final trial check, steam press, and live ready tracking.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. APPOINTMENT BOOKING, ENQUIRY & SATELLITE STORE MAP */}
        <section id="booking" className="scroll-mt-20 py-10 sm:py-14 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="grid gap-6 lg:grid-cols-12 items-stretch">
              {/* Appointment Booking Card */}
              <div className="relative lg:col-span-7 overflow-hidden rounded-2xl border border-[#DCE3EC] bg-gradient-to-br from-white via-[#FAFBFD] to-[#F3F6FA] p-6 sm:p-7 flex flex-col justify-between shadow-[0_14px_34px_-18px_rgba(17,20,24,0.14)]">
                <svg
                  viewBox="0 0 600 420"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full text-[#1E3246]"
                >
                  <circle cx="570" cy="40" r="145" fill="currentColor" fillOpacity="0.035" />
                  <circle cx="570" cy="40" r="95" stroke="currentColor" strokeOpacity="0.08" strokeWidth="1.25" />
                  <path
                    d="M420 420C475 340 535 335 600 260V420H420Z"
                    fill="#C88A1E"
                    fillOpacity="0.055"
                  />
                  <line x1="390" y1="410" x2="590" y2="220" stroke="#C88A1E" strokeOpacity="0.12" strokeWidth="1.25" strokeDasharray="5 5" />
                </svg>

                <div className="relative z-10">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-5 border-b border-[#E5E7EB]">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#A12335]">
                        Store Visit
                      </p>
                      <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#111418] mt-1">
                        Book Your Fitting Appointment
                      </h2>
                    </div>
                    <div className="inline-flex items-center gap-2 text-xs font-medium text-[#4B5563] bg-white px-3.5 py-2 rounded-full border border-[#E5E7EB]">
                      <Clock className="h-3.5 w-3.5 text-[#1E3246]" />
                      <span>Mon &ndash; Sat &bull; {monSatLabel}</span>
                    </div>
                  </div>

                  {!appointmentsOpen ? (
                    <div className="p-6 rounded-xl bg-white border border-[#D1D5DB] text-sm text-[#111418] space-y-3">
                      <p className="font-semibold text-base">Online Appointment Booking Paused</p>
                      <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                        Walk-in fittings are open during studio hours ({monSatLabel}), or call our desk directly to confirm a time slot.
                      </p>
                      <a
                        href={`tel:${(shop?.phone || "+919876543210").replace(/\s+/g, "")}`}
                        className="inline-flex items-center gap-2 rounded-full bg-[#111418] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3246] transition-colors"
                      >
                        <Phone className="h-3.5 w-3.5" /> Call {shop?.phone || "+91 98765 43210"}
                      </a>
                    </div>
                  ) : apptReceipt ? (
                    <div className="rounded-xl border border-[#145A3E]/30 bg-[#F2FAF6] p-5 text-sm text-[#111418] space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#145A3E]" />
                          <div>
                            <p className="font-semibold text-base text-[#111418]">Appointment Request Received</p>
                            <p className="text-xs text-[#4B5563] mt-0.5">
                              Thank you, <strong>{apptReceipt.customerName}</strong>. Our reception desk will confirm shortly.
                            </p>
                          </div>
                        </div>
                        <span className="rounded-md bg-white border border-[#145A3E]/30 px-2.5 py-1 font-mono-tech text-xs font-bold text-[#145A3E]">
                          {apptReceipt.referenceCode}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="rounded-full bg-white border border-[#DCE3EC] px-3 py-1 font-medium text-[#1E3246]">
                          Garment: {apptReceipt.serviceType}
                        </span>
                        <span className="rounded-full bg-white border border-[#DCE3EC] px-3 py-1 font-medium text-[#1E3246]">
                          Date: {apptReceipt.preferredDate}
                        </span>
                        <span className="rounded-full bg-white border border-[#DCE3EC] px-3 py-1 font-medium text-[#1E3246]">
                          Slot: {apptReceipt.preferredSlot}
                        </span>
                      </div>
                      <div className="pt-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setApptReceipt(null);
                            setApptServerError(null);
                            apptForm.reset({
                              preferredSlot: "11:30 AM - 12:30 PM",
                              serviceType: "SUIT",
                              preferredDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
                            });
                          }}
                        >
                          Book Another Appointment
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={onBookAppointment} noValidate className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {apptServerError && (
                        <div className="sm:col-span-2 rounded-xl border border-[#A12335]/35 bg-[#FBECEF] px-3.5 py-2.5 text-xs font-medium text-[#A12335]">
                          {apptServerError}
                        </div>
                      )}
                      <div>
                        <label htmlFor="clientName" className="block text-xs font-semibold text-[#374151] mb-1.5">
                          Full Name *
                        </label>
                        <Input
                          id="clientName"
                          autoComplete="name"
                          aria-invalid={Boolean(apptForm.formState.errors.customerName)}
                          {...apptForm.register("customerName")}
                          placeholder="e.g. Aarav Sharma"
                          className="bg-white"
                        />
                        {apptForm.formState.errors.customerName && (
                          <p className="mt-1 text-xs text-[#A12335]">{apptForm.formState.errors.customerName.message}</p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="clientPhone" className="block text-xs font-semibold text-[#374151] mb-1.5">
                          Mobile Number *
                        </label>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 border-r border-[#DCE3EC] pr-2 text-xs font-semibold text-[#5B626E]">
                            +91
                          </span>
                          <Input
                            id="clientPhone"
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel"
                            maxLength={10}
                            aria-invalid={Boolean(apptForm.formState.errors.phone)}
                            {...apptForm.register("phone", {
                              onChange: (e) => {
                                e.target.value = cleanPhoneInput(e.target.value);
                              },
                            })}
                            placeholder="9876543210"
                            className="bg-white pl-12"
                          />
                        </div>
                        {apptForm.formState.errors.phone && (
                          <p className="mt-1 text-xs text-[#A12335]">{apptForm.formState.errors.phone.message}</p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="clientEmail" className="block text-xs font-semibold text-[#374151] mb-1.5">
                          Email (Optional)
                        </label>
                        <Input
                          id="clientEmail"
                          type="email"
                          autoComplete="email"
                          aria-invalid={Boolean(apptForm.formState.errors.email)}
                          {...apptForm.register("email")}
                          placeholder="you@example.com"
                          className="bg-white"
                        />
                        {apptForm.formState.errors.email && (
                          <p className="mt-1 text-xs text-[#A12335]">{apptForm.formState.errors.email.message}</p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="garmentType" className="block text-xs font-semibold text-[#374151] mb-1.5">
                          Garment Type
                        </label>
                        <Select id="garmentType" {...apptForm.register("serviceType")} className="bg-white">
                          <option value="SUIT">3-Piece / 2-Piece Suit</option>
                          <option value="BLAZER">Blazer / Sport Coat</option>
                          <option value="SHIRT">Formal Shirt</option>
                          <option value="TROUSERS">Trousers / Pant</option>
                          <option value="KURTA">Kurta / Bandhgala</option>
                          <option value="CUSTOM">Safari Suit / Pyjama / Other</option>
                        </Select>
                      </div>
                      <div>
                        <label htmlFor="fittingDate" className="block text-xs font-semibold text-[#374151] mb-1.5">
                          Preferred Date *
                        </label>
                        <Input
                          id="fittingDate"
                          type="date"
                          min={todayIso}
                          max={maxBookingIso}
                          aria-invalid={Boolean(apptForm.formState.errors.preferredDate)}
                          {...apptForm.register("preferredDate")}
                          className="bg-white"
                        />
                        {apptForm.formState.errors.preferredDate && (
                          <p className="mt-1 text-xs text-[#A12335]">{apptForm.formState.errors.preferredDate.message}</p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="fittingNotes" className="block text-xs font-semibold text-[#374151] mb-1.5">
                          Notes (Optional)
                        </label>
                        <Input
                          id="fittingNotes"
                          maxLength={500}
                          {...apptForm.register("notes")}
                          placeholder="e.g. Bringing 3.5m suit cloth"
                          className="bg-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-[#374151] mb-1.5">
                          Preferred Time Slot *
                        </label>
                        <input type="hidden" {...apptForm.register("preferredSlot")} />
                        <div className="flex flex-wrap gap-2">
                          {TIME_SLOTS.map((slot) => {
                            const active = selectedSlot === slot;
                            return (
                              <button
                                key={slot}
                                type="button"
                                onClick={() => apptForm.setValue("preferredSlot", slot, { shouldValidate: true })}
                                className={`rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                                  active
                                    ? "border-[#111418] bg-[#111418] text-white shadow-xs"
                                    : "border-[#CBD4E0] bg-white text-[#374151] hover:border-[#111418]"
                                }`}
                              >
                                {slot}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="sm:col-span-2 pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <p className="text-xs text-[#6B7280]">
                          Confirmed directly by Fashion Villa reception desk.
                        </p>
                        <Button type="submit" loading={apptForm.formState.isSubmitting} loadingText="Reserving…">
                          Confirm Appointment
                        </Button>
                      </div>
                    </form>
                  )}
                </div>

                <div className="relative z-10 mt-5 pt-4 border-t border-[#DCE3EC] grid grid-cols-3 gap-3 text-center sm:text-left">
                  <div>
                    <span className="mx-auto sm:mx-0 mb-1.5 block h-0.5 w-6 rounded-full bg-[#A12335]/75" />
                    <p className="text-xs font-semibold text-[#111418]">Zero Wait</p>
                    <p className="text-[11px] text-[#6B7280]">Reserved fitting slot</p>
                  </div>
                  <div>
                    <span className="mx-auto sm:mx-0 mb-1.5 block h-0.5 w-6 rounded-full bg-[#1E3246]/75" />
                    <p className="text-xs font-semibold text-[#111418]">Master Cutter</p>
                    <p className="text-[11px] text-[#6B7280]">Exact body sizing</p>
                  </div>
                  <div>
                    <span className="mx-auto sm:mx-0 mb-1.5 block h-0.5 w-6 rounded-full bg-[#145A3E]/75" />
                    <p className="text-xs font-semibold text-[#111418]">Trial Check</p>
                    <p className="text-[11px] text-[#6B7280]">Free fit adjustment</p>
                  </div>
                </div>
              </div>

              {/* Quick Enquiry Card */}
              <div id="enquiry" className="relative scroll-mt-20 lg:col-span-5 overflow-hidden rounded-2xl border border-[#DCE3EC] bg-gradient-to-br from-white via-[#FAFBFD] to-[#F4F6FA] p-6 sm:p-7 flex flex-col justify-between shadow-[0_14px_34px_-18px_rgba(17,20,24,0.14)]">
                <svg
                  viewBox="0 0 460 440"
                  fill="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full text-[#A12335]"
                >
                  <rect
                    x="330"
                    y="-30"
                    width="150"
                    height="150"
                    rx="28"
                    transform="rotate(20 330 -30)"
                    fill="currentColor"
                    fillOpacity="0.04"
                  />
                  <circle cx="430" cy="400" r="115" fill="#1E3246" fillOpacity="0.04" />
                  <circle cx="430" cy="400" r="76" stroke="#1E3246" strokeOpacity="0.08" strokeWidth="1.25" />
                </svg>

                <div className="relative z-10">
                  <div className="pb-4 mb-5 border-b border-[#E5E7EB]">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#A12335]">
                      Contact Desk
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#111418] mt-1">
                      Quick Enquiry
                    </h2>
                  </div>

                  {enqReceipt ? (
                    <div className="rounded-xl border border-[#145A3E]/30 bg-[#F2FAF6] p-5 text-sm space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#145A3E]" />
                          <div>
                            <p className="font-semibold text-[#111418]">Enquiry Sent to Fashion Villa</p>
                            <p className="mt-0.5 text-xs text-[#4B5563]">
                              Topic: <strong>{enqReceipt.subject}</strong>. Our desk will reply shortly.
                            </p>
                          </div>
                        </div>
                        <span className="rounded-md bg-white border border-[#145A3E]/30 px-2 py-0.5 font-mono-tech text-[11px] font-bold text-[#145A3E]">
                          {enqReceipt.referenceCode}
                        </span>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEnqReceipt(null);
                          setEnqServerError(null);
                        }}
                      >
                        Send Another Enquiry
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={onSendEnquiry} noValidate className="space-y-3.5">
                      {enqServerError && (
                        <div className="rounded-xl border border-[#A12335]/35 bg-[#FBECEF] px-3.5 py-2.5 text-xs font-medium text-[#A12335]">
                          {enqServerError}
                        </div>
                      )}
                      <div>
                        <label htmlFor="enq-name" className="block text-xs font-semibold text-[#374151] mb-1.5">
                          Your Name *
                        </label>
                        <Input
                          id="enq-name"
                          autoComplete="name"
                          aria-invalid={Boolean(enqForm.formState.errors.name)}
                          {...enqForm.register("name")}
                          placeholder="e.g. Vikram Singh"
                          className="bg-white"
                        />
                        {enqForm.formState.errors.name && (
                          <p className="mt-1 text-xs text-[#A12335]">{enqForm.formState.errors.name.message}</p>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="enq-phone" className="block text-xs font-semibold text-[#374151] mb-1.5">
                            Mobile Number *
                          </label>
                          <div className="relative">
                            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 border-r border-[#DCE3EC] pr-2 text-xs font-semibold text-[#5B626E]">
                              +91
                            </span>
                            <Input
                              id="enq-phone"
                              type="tel"
                              inputMode="numeric"
                              autoComplete="tel"
                              maxLength={10}
                              aria-invalid={Boolean(enqForm.formState.errors.phone)}
                              {...enqForm.register("phone", {
                                onChange: (e) => {
                                  e.target.value = cleanPhoneInput(e.target.value);
                                },
                              })}
                              placeholder="9829011223"
                              className="bg-white pl-12"
                            />
                          </div>
                          {enqForm.formState.errors.phone && (
                            <p className="mt-1 text-xs text-[#A12335]">{enqForm.formState.errors.phone.message}</p>
                          )}
                        </div>
                        <div>
                          <label htmlFor="enq-email" className="block text-xs font-semibold text-[#374151] mb-1.5">
                            Email (Optional)
                          </label>
                          <Input
                            id="enq-email"
                            type="email"
                            autoComplete="email"
                            aria-invalid={Boolean(enqForm.formState.errors.email)}
                            {...enqForm.register("email")}
                            placeholder="you@example.com"
                            className="bg-white"
                          />
                          {enqForm.formState.errors.email && (
                            <p className="mt-1 text-xs text-[#A12335]">{enqForm.formState.errors.email.message}</p>
                          )}
                        </div>
                      </div>
                      <div>
                        <label htmlFor="enq-sub" className="block text-xs font-semibold text-[#374151] mb-1.5">
                          Subject *
                        </label>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                          {ENQUIRY_TOPICS.map((topic) => (
                            <button
                              key={topic}
                              type="button"
                              onClick={() => enqForm.setValue("subject", topic, { shouldValidate: true })}
                              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                enqSubjectVal === topic
                                  ? "border-[#111418] bg-[#111418] text-white"
                                  : "border-[#DCE3EC] bg-white text-[#4B5563] hover:border-[#111418]"
                              }`}
                            >
                              {topic}
                            </button>
                          ))}
                        </div>
                        <Input
                          id="enq-sub"
                          aria-invalid={Boolean(enqForm.formState.errors.subject)}
                          {...enqForm.register("subject")}
                          placeholder="Wedding suits & kurtas"
                          className="bg-white"
                        />
                        {enqForm.formState.errors.subject && (
                          <p className="mt-1 text-xs text-[#A12335]">{enqForm.formState.errors.subject.message}</p>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label htmlFor="enq-msg" className="block text-xs font-semibold text-[#374151]">
                            Message *
                          </label>
                          <span className="text-[11px] tabular-nums text-[#6B7280]">{enqMessageVal.length}/1000</span>
                        </div>
                        <Textarea
                          id="enq-msg"
                          maxLength={1000}
                          aria-invalid={Boolean(enqForm.formState.errors.message)}
                          {...enqForm.register("message")}
                          placeholder="Share garment count, preferred delivery date, or cloth questions…"
                          className="bg-white"
                        />
                        {enqForm.formState.errors.message && (
                          <p className="mt-1 text-xs text-[#A12335]">{enqForm.formState.errors.message.message}</p>
                        )}
                      </div>
                      <Button
                        type="submit"
                        variant="accent"
                        className="w-full"
                        loading={enqForm.formState.isSubmitting}
                        loadingText="Sending…"
                      >
                        Send Enquiry
                      </Button>
                    </form>
                  )}
                </div>

                <div className="relative z-10 mt-5 pt-4 border-t border-[#DCE3EC] grid grid-cols-2 gap-3 text-center sm:text-left">
                  <div>
                    <span className="mx-auto sm:mx-0 mb-1.5 block h-0.5 w-6 rounded-full bg-[#A12335]/75" />
                    <p className="text-xs font-semibold text-[#111418]">Direct Desk</p>
                    <p className="text-[11px] text-[#6B7280]">Handled by studio staff</p>
                  </div>
                  <div>
                    <span className="mx-auto sm:mx-0 mb-1.5 block h-0.5 w-6 rounded-full bg-[#1E3246]/75" />
                    <p className="text-xs font-semibold text-[#111418]">Group Bookings</p>
                    <p className="text-[11px] text-[#6B7280]">Wedding &amp; family estimates</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Row 2: Showroom Image Store Info + Edge-to-Edge Satellite Map */}
            <div className="overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white grid grid-cols-1 lg:grid-cols-12 shadow-sm">
              <div className="relative lg:col-span-5 overflow-hidden bg-[#F5F2EC] p-6 sm:p-8 flex flex-col justify-between gap-6">
                <img
                  src="/atelier/store-interior.webp"
                  alt=""
                  aria-hidden="true"
                  width={1200}
                  height={900}
                  loading="lazy"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#FAF8F4]/95 via-[#FAF8F4]/86 to-[#FAF8F4]/60" />

                <div className="relative z-10 space-y-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#A12335]">
                      Visit Our Studio
                    </p>
                    <h3 className="font-display text-2xl font-medium text-[#111418] mt-1">
                      Fashion Villa &bull; Designer Studio
                    </h3>
                  </div>

                  <div className="space-y-2.5 text-xs sm:text-sm text-[#4B5563]">
                    <p className="flex items-start gap-2.5">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#A12335]" />
                      <span className="font-medium text-[#111418]">
                        {shop?.address || "Near Tower Chauk, Sarai Road, Gaya, Bihar - 823001"}
                      </span>
                    </p>
                    <p className="flex items-center gap-2.5">
                      <Clock className="h-4 w-4 shrink-0 text-[#4B5563]" />
                      <span>Mon &ndash; Sat: {monSatLabel} &bull; Sun: {sunLabel}</span>
                    </p>
                    <p className="flex items-center gap-2.5">
                      <Phone className="h-4 w-4 shrink-0 text-[#4B5563]" />
                      <span className="font-medium text-[#111418]">{shop?.phone || "+91 98765 43210"}</span>
                    </p>
                  </div>
                </div>

                <div className="relative z-10 flex flex-wrap items-center gap-3">
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=24.797474,85.010788"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-[#111418] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3246] transition-colors shadow-sm"
                  >
                    Open Google Maps <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <a
                    href={`tel:${(shop?.phone || "+919876543210").replace(/\s+/g, "")}`}
                    className="inline-flex items-center gap-2 rounded-full border border-[#D1D5DB] bg-white/95 px-5 py-2.5 text-xs font-semibold text-[#111418] hover:border-[#111418] transition-colors shadow-xs"
                  >
                    <Phone className="h-3.5 w-3.5" /> Call Desk
                  </a>
                </div>
              </div>

              <div className="lg:col-span-7 bg-[#F3F4F6] border-t lg:border-t-0 lg:border-l border-[#E5E7EB]">
                <iframe
                  title="Fashion Villa Satellite Location Map"
                  src="https://maps.google.com/maps?q=24.797474,85.010788&t=k&z=18&ie=UTF8&iwloc=&output=embed"
                  width="800"
                  height="320"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-[260px] sm:h-[320px] lg:h-full lg:min-h-[300px] w-full border-0"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 6. QUICK FAQ SECTION */}
        <section id="faq" aria-labelledby="faq-heading" className="scroll-mt-20 py-10 sm:py-14 bg-[#F7F7F7] border-t border-[#E5E7EB]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-8">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#A12335] mb-1">
                Questions &amp; Answers
              </p>
              <h2 id="faq-heading" className="font-display text-2xl sm:text-3xl font-medium text-[#111418]">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="space-y-2.5">
              {FAQ_ITEMS.map((faq) => (
                <details
                  key={faq.q}
                  className="fv-faq-item rounded-xl border border-[#E5E7EB] bg-white px-5 py-4 transition-colors open:border-[#111418]/30"
                >
                  <summary className="text-sm sm:text-base font-medium text-[#111418] select-none">
                    {faq.q}
                  </summary>
                  <p className="mt-2.5 pl-5 text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                    {faq.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* 6. CLEAN FOOTER */}
      <footer className="bg-[#111418] text-[#D1D5DB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <FashionVillaEmblem light className="h-9 w-auto" />
            <div>
              <p className="font-semibold tracking-[0.14em] text-sm uppercase text-white">
                {shop?.shopName || "Fashion Villa"}
              </p>
              <p className="text-xs text-[#9CA3AF]">
                {shop?.address || "Near Tower Chauk, Sarai Road, Gaya, Bihar - 823001"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#9CA3AF]">
            <a href="#catalogue" className="hover:text-white transition-colors">Catalogue &amp; Prices</a>
            <a href="#cloth-guide" className="hover:text-white transition-colors">Cloth Guide</a>
            <a href="#craft" className="hover:text-white transition-colors">Process</a>
            <a href="#booking" className="hover:text-white transition-colors">Book Fitting</a>
            <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
            <Link href={user ? "/app" : "/login"} className="text-white hover:underline">
              {user ? "Open Staff Portal →" : "Staff Sign In →"}
            </Link>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#9CA3AF]">
            <span>&copy; {new Date().getFullYear()} Fashion Villa Tailoring</span>
            <span>Powered by StitchVilla</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
