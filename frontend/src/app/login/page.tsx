"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/components/providers";
import { FashionVillaEmblem, FashionVillaLoader } from "@/components/brand-elements";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const loginSchema = z.object({
  identifier: z.string().min(3, "Enter phone number or email"),
  password: z.string().min(4, "Password is required"),
});

export default function LoginPage() {
  const { user, loading, login, notify } = useAuth();
  const router = useRouter();
  const [showPw, setShowPw] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.replace("/app");
    }
  }, [loading, user, router]);

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  if (loading || user) {
    return <FashionVillaLoader fullScreen label="Opening Staff Portal…" />;
  }

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const user = await login(values.identifier, values.password);
      notify(`Welcome back, ${user.name}`);
      router.push("/app");
    } catch (err: any) {
      notify(err.message || "Sign in failed", "error");
    }
  });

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
                    placeholder="Enter registered mobile number or email"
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
                      placeholder="Enter your password"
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

                <Button type="submit" className="w-full" loading={form.formState.isSubmitting} loadingText="Signing in…">
                  Sign In to StitchVilla
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
