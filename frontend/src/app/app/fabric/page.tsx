"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { FashionVillaLoader } from "@/components/brand-elements";

export default function FabricRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/app/orders");
  }, [router]);

  return (
    <AppShell>
      <FashionVillaLoader label="Opening orders…" />
    </AppShell>
  );
}
