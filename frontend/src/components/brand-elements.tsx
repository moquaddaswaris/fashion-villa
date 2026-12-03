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
  label = "Loading Fashion Villa Atelier…",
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
          compact ? "h-16 w-16" : "h-24 w-24"
        }`}
      >
        <div className="fv-stitch-ring absolute inset-0 rounded-full border-2 border-dashed border-[#A12335]/60" />
        <div className="fv-stitch-ring absolute inset-1.5 rounded-full border border-dashed border-[#111418]/25 [animation-direction:reverse]" />
        <div
          className={`flex items-center justify-center rounded-full bg-white shadow-md shadow-[#111418]/10 ${
            compact ? "h-12 w-12" : "h-16 w-16"
          }`}
        >
          <FashionVillaEmblem
            className={`fv-logo-pulse ${compact ? "h-7 w-auto" : "h-10 w-auto"}`}
          />
        </div>
      </div>

      {!compact && (
        <p className="font-display mt-3 text-xl font-bold tracking-wide text-[#111418]">
          Fashion Villa
        </p>
      )}

      <div className="mt-2.5 h-1 w-28 overflow-hidden rounded-full bg-[#DCE3EC]">
        <div className="fv-thread-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#111418] via-[#A12335] to-[#F2CC38]" />
      </div>

      <p className="font-mono-tech mt-2 text-[11px] uppercase tracking-widest text-[#5B626E]">
        {label}
      </p>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6F9] px-4">
        {inner}
      </div>
    );
  }

  return inner;
}

export function CuttingTableIllustration() {
  return (
    <svg
      className="w-full h-auto float-slow"
      viewBox="0 0 540 420"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Tailoring tools illustration including L-square ruler, black shears, yellow and white measuring tape, French curve, and spools of thread"
    >
      {/* Cool Drafting Grid Lines */}
      <g stroke="#E4EAF2" strokeWidth="1">
        <line x1="20" y1="70" x2="520" y2="70" strokeDasharray="4 4" />
        <line x1="20" y1="210" x2="520" y2="210" strokeDasharray="4 4" />
        <line x1="20" y1="350" x2="520" y2="350" strokeDasharray="4 4" />
        <line x1="140" y1="20" x2="140" y2="400" strokeDasharray="4 4" />
        <line x1="400" y1="20" x2="400" y2="400" strokeDasharray="4 4" />
      </g>

      {/* 1. Cool Ash / Steel-Tipped Tailor L-Square Ruler */}
      <g transform="translate(55, 38) rotate(-4)">
        <rect x="0" y="0" width="240" height="26" rx="2" fill="#D2C2AE" stroke="#6E6256" strokeWidth="1.2" />
        <rect x="214" y="0" width="28" height="310" rx="2" fill="#C4B199" stroke="#6E6256" strokeWidth="1.2" />
        <polygon points="214,26 192,26 214,48" fill="#D5DCE4" stroke="#5B626E" strokeWidth="1" />
        <rect x="0" y="0" width="12" height="26" fill="#D5DCE4" />
        <rect x="214" y="298" width="28" height="12" fill="#D5DCE4" />
        <g stroke="#2C2E33" strokeWidth="1">
          <line x1="25" y1="0" x2="25" y2="8" />
          <line x1="45" y1="0" x2="45" y2="11" />
          <line x1="65" y1="0" x2="65" y2="8" />
          <line x1="85" y1="0" x2="85" y2="11" />
          <line x1="105" y1="0" x2="105" y2="8" />
          <line x1="125" y1="0" x2="125" y2="11" />
          <line x1="145" y1="0" x2="145" y2="8" />
          <line x1="165" y1="0" x2="165" y2="11" />
          <line x1="185" y1="0" x2="185" y2="8" />
          <line x1="214" y1="45" x2="224" y2="45" />
          <line x1="214" y1="70" x2="227" y2="70" />
          <line x1="214" y1="95" x2="224" y2="95" />
          <line x1="214" y1="120" x2="227" y2="120" />
          <line x1="214" y1="145" x2="224" y2="145" />
          <line x1="214" y1="170" x2="227" y2="170" />
          <line x1="214" y1="195" x2="224" y2="195" />
          <line x1="214" y1="220" x2="227" y2="220" />
          <line x1="214" y1="245" x2="224" y2="245" />
          <line x1="214" y1="270" x2="227" y2="270" />
        </g>
      </g>

      {/* 2. Cool Porcelain Armhole French Curve Ruler */}
      <g transform="translate(335, 95) rotate(8)">
        <path
          d="M35 10 C75 5, 95 45, 65 65 C45 78, 30 60, 46 48 C56 41, 48 28, 34 33 C12 42, 18 98, 72 135 C105 157, 132 168, 145 178 L134 188 C92 178, 38 152, 12 105 C-8 68, 2 15, 35 10 Z"
          fill="#E6ECF2"
          stroke="#9AA6B6"
          strokeWidth="1.5"
        />
        <circle cx="24" cy="24" r="2.5" fill="#F4F6F9" stroke="#9AA6B6" />
        <circle cx="88" cy="154" r="2.5" fill="#F4F6F9" stroke="#9AA6B6" />
      </g>

      {/* 3. Curving Yellow & White Inch Measuring Tape */}
      <g>
        <path
          d="M40 315 C120 265, 220 365, 340 295 C415 250, 470 280, 505 255"
          stroke="#FFFFFF"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path
          d="M40 315 C120 265, 220 365, 340 295 C415 250, 470 280, 505 255"
          stroke="#AEB7C4"
          strokeWidth="18"
          strokeLinecap="round"
          strokeDasharray="1.5 9"
          opacity="0.85"
        />
        <path
          d="M40 315 C120 265, 220 365, 340 295 C415 250, 470 280, 505 255"
          stroke="#111418"
          strokeWidth="19"
          strokeLinecap="round"
          opacity="0.08"
        />

        <path
          d="M75 245 C155 315, 290 215, 395 310 C445 352, 485 335, 512 315"
          stroke="#F2CC38"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path
          d="M75 245 C155 315, 290 215, 395 310 C445 352, 485 335, 512 315"
          stroke="#111418"
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray="1.5 10"
          opacity="0.65"
        />
        <rect
          x="64"
          y="236"
          width="14"
          height="18"
          rx="2"
          transform="rotate(38 64 236)"
          fill="#DCE2EA"
          stroke="#5B626E"
          strokeWidth="1"
        />
      </g>

      {/* 4. Heavy-Duty Obsidian Tailor Shears with Subtle Crimson/Steel Pivot */}
      <g transform="translate(135, 92) rotate(-18)">
        <path
          d="M95 92 L225 78 C236 77, 244 82, 248 86 L95 104 Z"
          fill="#22262E"
          stroke="#111418"
          strokeWidth="1.5"
        />
        <path d="M105 91 L238 82 L105 96 Z" fill="#9AA4B2" opacity="0.7" />
        <path d="M92 102 L236 105 C242 105, 246 101, 248 97 L95 94 Z" fill="#111418" />
        <path
          d="M98 92 C76 72, 32 62, 16 82 C2 99, 20 122, 48 118 C68 115, 82 105, 96 100"
          fill="none"
          stroke="#111418"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M96 102 C78 124, 34 152, 14 134 C-4 118, 12 96, 40 100 C62 103, 80 104, 94 102"
          fill="none"
          stroke="#111418"
          strokeWidth="13"
          strokeLinecap="round"
        />
        <circle cx="104" cy="96" r="7" fill="#A12335" stroke="#111418" strokeWidth="1.5" />
        <circle cx="104" cy="96" r="2.5" fill="#FFFFFF" />
      </g>

      {/* 5. Spools of Slate & Crimson Tailor Thread + Needle */}
      <g transform="translate(425, 36)">
        <rect x="6" y="10" width="34" height="44" rx="2" fill="#35506B" />
        <line x1="6" y1="18" x2="40" y2="18" stroke="#22364A" strokeWidth="1.2" />
        <line x1="6" y1="26" x2="40" y2="26" stroke="#22364A" strokeWidth="1.2" />
        <line x1="6" y1="34" x2="40" y2="34" stroke="#22364A" strokeWidth="1.2" />
        <line x1="6" y1="42" x2="40" y2="42" stroke="#22364A" strokeWidth="1.2" />
        <rect x="2" y="4" width="42" height="6" rx="2" fill="#DCE2EA" stroke="#5B626E" strokeWidth="1" />
        <rect x="2" y="54" width="42" height="6" rx="2" fill="#DCE2EA" stroke="#5B626E" strokeWidth="1" />

        <g transform="translate(48, 22)">
          <rect x="5" y="8" width="28" height="36" rx="2" fill="#A12335" />
          <rect x="2" y="3" width="34" height="5" rx="1.5" fill="#DCE2EA" stroke="#5B626E" strokeWidth="1" />
          <rect x="2" y="44" width="34" height="5" rx="1.5" fill="#DCE2EA" stroke="#5B626E" strokeWidth="1" />
        </g>

        <path
          d="M23 60 C23 95, -25 90, -10 125"
          stroke="#A12335"
          strokeWidth="1.5"
          strokeDasharray="3 2"
          fill="none"
        />
        <line x1="-22" y1="115" x2="12" y2="138" stroke="#5B626E" strokeWidth="1.8" strokeLinecap="round" />
      </g>

      {/* 6. Minimalist Steel & Wood Coat Hanger Silhouette */}
      <g transform="translate(36, 338)">
        <path
          d="M58 14 C58 6, 68 4, 68 12 C68 16, 63 18, 63 22 L114 44 C119 46, 118 52, 112 52 L14 52 C8 52, 7 46, 12 44 L63 22"
          fill="none"
          stroke="#111418"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="24" y1="52" x2="102" y2="52" stroke="#35506B" strokeWidth="2.5" />
      </g>
    </svg>
  );
}
