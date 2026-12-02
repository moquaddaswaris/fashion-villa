import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "flex min-h-[44px] w-full rounded-xl border border-[#CBD4E0] bg-[#F8FAFC] px-3.5 py-2 text-base text-[#111418] placeholder:text-[#7E8794] focus:border-[#111418] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[92px] w-full rounded-xl border border-[#CBD4E0] bg-[#F8FAFC] px-3.5 py-2 text-base text-[#111418] placeholder:text-[#7E8794] focus:border-[#111418] focus:bg-white focus:outline-none",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "flex min-h-[44px] w-full rounded-xl border border-[#CBD4E0] bg-[#F8FAFC] px-3.5 py-2 text-base text-[#111418] focus:border-[#111418] focus:bg-white focus:outline-none",
        className
      )}
      {...props}
    />
  )
);
Select.displayName = "Select";
