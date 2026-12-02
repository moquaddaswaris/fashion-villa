import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium tracking-wide transition-all disabled:pointer-events-none disabled:opacity-50 min-h-[44px] px-5 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-[#111418] text-white hover:bg-[#242B35] shadow-md shadow-[#111418]/20",
        accent: "bg-[#1E3246] text-white hover:bg-[#2E4A66] shadow-md shadow-[#1E3246]/25",
        outline:
          "border border-dashed border-[#9BA6B5] bg-white text-[#111418] hover:border-[#111418] hover:bg-[#F4F6F9] shadow-xs",
        ghost: "hover:bg-[#E9EEF4] text-[#111418]",
        destructive: "bg-[#A12335] text-white hover:bg-[#841B2A] shadow-md shadow-[#A12335]/20",
      },
      size: {
        default: "min-h-[44px] px-5 py-2",
        sm: "min-h-[36px] px-3.5 py-1.5 text-xs",
        lg: "min-h-[48px] px-7 py-3 text-base",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => (
    <button ref={ref} type={type} className={cn(buttonVariants({ variant, size, className }))} {...props} />
  )
);
Button.displayName = "Button";
