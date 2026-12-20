import React from "react";

export function FashionVillaEmblem({
  className = "h-9 w-auto",
  light = false,
}: {
  className?: string;
  light?: boolean;
}) {
  return (
    <img
      src={light ? "/fashion-villa-emblem-light.png" : "/fashion-villa-emblem.png"}
      alt="Fashion Villa"
      className={`shrink-0 object-contain select-none ${className}`}
    />
  );
}

export function FashionVillaLoader({
  label = "Preparing Atelier",
  compact = false,
  fullScreen = false,
}: {
  label?: string;
  compact?: boolean;
  fullScreen?: boolean;
}) {
  const inner = (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? "py-6" : "py-14"
      }`}
      role="status"
      aria-live="polite"
    >
      <div
        className={`relative flex items-center justify-center ${
          compact ? "h-14 w-14" : "h-20 w-20"
        }`}
      >
        {/* Hairline champagne-gold & obsidian luxury orbit */}
        <span
          aria-hidden="true"
          className="fv-luxury-ring absolute inset-0 rounded-full"
        />
        <span
          aria-hidden="true"
          className="absolute inset-[3px] rounded-full bg-white shadow-sm ring-1 ring-[#E5E0D5]"
        />
        <FashionVillaEmblem
          className={`relative z-10 fv-logo-settle ${compact ? "h-6 w-auto" : "h-9 w-auto"}`}
        />
      </div>

      {!compact && (
        <p className="font-display mt-4 text-sm font-semibold uppercase tracking-[0.28em] text-[#111418]">
          Fashion Villa
        </p>
      )}

      <div className="mt-2.5 h-[1.5px] w-32 overflow-hidden rounded-full bg-[#E6E1D8]">
        <div className="fv-silk-shimmer h-full w-1/2 rounded-full" />
      </div>

      <p className="mt-2 text-[11px] font-medium tracking-[0.14em] uppercase text-[#6B7280]">
        {label}
      </p>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4">
        {inner}
      </div>
    );
  }

  return inner;
}
