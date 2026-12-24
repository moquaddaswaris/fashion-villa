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
          className={`relative z-10 fv-logo-settle ${compact ? "h-7 w-7" : "h-10 w-10"}`}
        />
      </div>

      {!compact && (
        <p className="font-display mt-4 pl-[0.28em] text-sm font-semibold uppercase tracking-[0.28em] text-[#111418]">
          Fashion Villa
        </p>
      )}

      <div className="mt-2.5 h-[1.5px] w-32 overflow-hidden rounded-full bg-[#E6E1D8]">
        <div className="fv-silk-shimmer h-full w-1/2 rounded-full" />
      </div>

      <p className="mt-2 pl-[0.14em] text-[11px] font-medium uppercase tracking-[0.14em] text-[#6B7280]">
        {label}
      </p>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex min-h-dvh w-full items-center justify-center bg-[#FAF9F6] px-4">
        {inner}
      </div>
    );
  }

  return inner;
}

export function WireframePageLoader({
  cards = 3,
  compact = false,
}: {
  cards?: number;
  compact?: boolean;
}) {
  return (
    <div className="space-y-5" role="status" aria-live="polite" aria-label="Loading workspace content">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="fv-wireframe-bar h-7 w-48 rounded-lg" />
            <div className="fv-wireframe-bar h-3.5 w-72 max-w-[80vw] rounded-md" />
          </div>
          <div className="fv-wireframe-bar h-10 w-32 rounded-full" />
        </div>
      )}

      {!compact && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-dashed border-[#D3DCE6] bg-white/85 p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <div className="fv-wireframe-bar h-3 w-24 rounded" />
                <div className="fv-wireframe-bar h-5 w-5 rounded-md" />
              </div>
              <div className="fv-wireframe-bar h-6 w-20 rounded-md" />
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-dashed border-[#D3DCE6] bg-white p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="fv-wireframe-bar h-6 w-28 rounded-lg" />
                <div className="fv-wireframe-bar h-5 w-20 rounded-full" />
              </div>
              <div className="flex items-center gap-2">
                <div className="fv-wireframe-bar h-8 w-16 rounded-full" />
                <div className="fv-wireframe-bar h-8 w-20 rounded-full" />
              </div>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="fv-wireframe-bar h-12 rounded-xl" />
              <div className="fv-wireframe-bar h-12 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
