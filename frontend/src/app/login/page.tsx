"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/components/providers";
import { FashionVillaEmblem } from "@/components/brand-elements";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const loginSchema = z.object({
  identifier: z.string().min(3, "Enter phone number or email"),
  password: z.string().min(4, "Password is required"),
});

export default function LoginPage() {
  const { login, notify } = useAuth();
  const router = useRouter();
  const [showPw, setShowPw] = useState(false);

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const user = await login(values.identifier, values.password);
      notify(`Welcome back, ${user.name}`);
      router.push("/app");
    } catch (err: any) {
      notify(err.message || "Sign in failed", "error");
    }
  });

  const quickFill = (phone: string) => {
    form.setValue("identifier", phone);
    form.setValue("password", "stitch123");
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-[#F4F6F9]/95 border-b border-dashed border-[#CBD4E0]">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <FashionVillaEmblem className="h-9 w-auto" />
            <div className="leading-tight">
              <span className="block font-semibold tracking-[0.22em] text-sm uppercase text-[#111418] whitespace-nowrap">
                Fashion Villa
              </span>
              <span className="font-mono-tech block text-[9px] tracking-[0.12em] text-[#5B626E] uppercase">
                We Make According To Your Choice
              </span>
            </div>
          </Link>
          <Link href="/" className="inline-flex items-center gap-1.5 font-mono-tech text-xs uppercase text-[#5B626E] hover:text-[#111418]">
            <ArrowLeft className="h-3.5 w-3.5" /> Public Website
          </Link>
        </div>
        <div className="ruler-divider" />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <Card>
            <CardContent className="p-7 sm:p-8 space-y-6">
              <div className="flex items-center gap-3 border-b border-dashed border-[#CFD6E0] pb-5">
                <FashionVillaEmblem className="h-10 w-auto" />
                <div>
                  <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[#A12335]">
                    FASHION VILLA STAFF ACCESS
                  </span>
                  <h1 className="font-display text-3xl font-bold leading-none mt-0.5">StitchVilla</h1>
                </div>
              </div>

              <form onSubmit={onSubmit} className="space-y-4">
                <div>
                  <label htmlFor="identifier" className="font-mono-tech mb-1.5 block text-xs uppercase text-[#5B626E]">
                    Phone or Email
                  </label>
                  <Input
                    id="identifier"
                    autoComplete="username"
                    {...form.register("identifier")}
                    placeholder="9876500001 or azmat@fashionvilla.in"
                  />
                  {form.formState.errors.identifier && (
                    <p className="mt-1 text-xs text-[#A12335]">{form.formState.errors.identifier.message}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="password" className="font-mono-tech mb-1.5 block text-xs uppercase text-[#5B626E]">
                    Password
                  </label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPw ? "text" : "password"}
                      autoComplete="current-password"
                      {...form.register("password")}
                      className="pr-11"
                    />
                    <button
                      type="button"
                      aria-pressed={showPw}
                      aria-label={showPw ? "Hide password" : "Show password"}
                      onClick={() => setShowPw((v) => !v)}
                      className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-lg text-[#5B626E] hover:bg-[#EEF2F6] cursor-pointer"
                    >
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {form.formState.errors.password && (
                    <p className="mt-1 text-xs text-[#A12335]">{form.formState.errors.password.message}</p>
                  )}
                </div>

                <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? "Signing in…" : "Sign In to StitchVilla"}
                </Button>
              </form>

              <div className="border-t border-dashed border-[#CFD6E0] pt-4">
                <p className="font-mono-tech mb-2.5 text-[11px] uppercase tracking-wider text-[#5B626E]">
                  Quick Demo Accounts (pw: stitch123)
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Button type="button" variant="outline" size="sm" onClick={() => quickFill("9876500001")}>
                    Azmat (Owner)
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => quickFill("9876500006")}>
                    Moquaddas (Owner)
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => quickFill("9876500002")}>
                    Manager
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => quickFill("9876500003")}>
                    Tailor
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
