import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700/35 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none",
  {
    variants: {
      variant: {
        default:
          "voxora-shimmer-btn bg-[#0e1b1a] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_2px_8px_-2px_rgba(11,26,25,0.38)] hover:bg-[#132927] hover:-translate-y-[0.5px] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_8px_20px_-8px_rgba(13,148,136,0.42)] active:translate-y-0 active:scale-[0.985]",
        accent:
          "voxora-shimmer-btn bg-teal-700 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_2px_8px_-2px_rgba(15,118,110,0.38)] hover:bg-teal-800 hover:-translate-y-[0.5px] active:translate-y-0 active:scale-[0.985]",
        pro: "voxora-shimmer-btn bg-amber-700 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_2px_8px_-2px_rgba(180,83,9,0.4)] hover:bg-amber-800 hover:-translate-y-[0.5px] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_8px_20px_-8px_rgba(180,83,9,0.45)] active:translate-y-0 active:scale-[0.985]",
        secondary:
          "bg-[#f0f2ef] text-[#0e1413] border border-[#dfe3de] hover:bg-[#e7ebe6] hover:border-[#cfd5cf] active:scale-[0.985]",
        outline:
          "border border-[#d8ddd8] bg-white text-[#1a2220] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(14,20,19,0.03)] hover:bg-[#f7f9f7] hover:border-[#bfc7c1] active:scale-[0.985]",
        ghost:
          "text-[#4a5553] hover:bg-[#edf0ed] hover:text-[#0e1413] active:scale-[0.985]",
        destructive:
          "bg-red-600 text-white shadow-xs hover:bg-red-700 active:scale-[0.985]",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-11 rounded-xl px-6 text-sm font-semibold",
        icon: "h-9 w-9",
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
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
