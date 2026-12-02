import Link from "next/link";
import { FashionVillaEmblem } from "@/components/brand-elements";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center text-[#111418]">
      <FashionVillaEmblem className="h-12 w-auto mb-3" />
      <p className="font-mono-tech text-xs font-semibold uppercase tracking-widest text-[#A12335]">404 • OFF THE PATTERN</p>
      <h1 className="font-display mt-2 text-4xl font-bold">Page Not Found</h1>
      <p className="mt-2 max-w-md text-sm text-[#5B626E]">
        The Fashion Villa / StitchVilla page or order link you requested could not be found.
      </p>
      <div className="mt-6 flex gap-3">
        <Link
          href="/"
          className="rounded-full border border-dashed border-[#9BA6B5] bg-white px-5 py-2.5 text-sm font-medium hover:border-[#111418]"
        >
          Fashion Villa Home
        </Link>
        <Link
          href="/app"
          className="rounded-full bg-[#111418] px-5 py-2.5 text-sm font-medium text-white shadow-md shadow-[#111418]/20 hover:bg-[#1E3246]"
        >
          Staff Dashboard
        </Link>
      </div>
    </div>
  );
}
