import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium tracking-wide transition-all duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 min-h-[44px] px-5 cursor-pointer select-none",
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
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  loadingText?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", loading = false, loadingText, disabled, onClick, children, ...props }, ref) => {
    const [asyncPending, setAsyncPending] = React.useState(false);
    const mountedRef = React.useRef(true);

    React.useEffect(() => {
      mountedRef.current = true;
      return () => {
        mountedRef.current = false;
      };
    }, []);

    const isBusy = Boolean(loading || asyncPending);

    const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
      if (isBusy) {
        event.preventDefault();
        return;
      }
      if (!onClick) return;
      const result: unknown = onClick(event);
      if (
        result &&
        (typeof result === "object" || typeof result === "function") &&
        typeof (result as PromiseLike<unknown>).then === "function"
      ) {
        setAsyncPending(true);
        Promise.resolve(result).finally(() => {
          if (mountedRef.current) setAsyncPending(false);
        });
      }
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isBusy}
        aria-busy={isBusy || undefined}
        data-fv-loading={isBusy ? "true" : undefined}
        data-fv-spinner={isBusy ? "react" : undefined}
        onClick={handleClick}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      >
        {isBusy && <progress aria-hidden="true" className="fv-btn-spinner" />}
        {isBusy && loadingText ? loadingText : children}
      </button>
    );
  }
);
Button.displayName = "Button";
