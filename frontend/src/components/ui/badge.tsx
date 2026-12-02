import * as React from "react";
import { cn } from "@/lib/utils";

const TONES: Record<string, string> = {
  neutral: "bg-[#EEF2F6] text-[#353C47] border-[#CFD6E0]",
  accent: "bg-[#FEF7DB] text-[#5C4807] border-[#E8D27C]",
  success: "bg-[#E6F4EE] text-[#145A3E] border-[#B2DEC9]",
  danger: "bg-[#FBECEF] text-[#9E2133] border-[#E8B8C1]",
  info: "bg-[#E8F0F8] text-[#1E3246] border-[#BCCCE0]",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: keyof typeof TONES;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        TONES[tone] || TONES.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}
