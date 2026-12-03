import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-tight transition-colors",
  {
    variants: {
      variant: {
        default: "bg-[#0e1413] text-white",
        secondary: "bg-[#eff2ef] text-[#424d4a] border border-[#dfe4df]",
        free: "bg-teal-50/90 text-teal-900 border border-teal-200/80",
        pro: "bg-amber-50/95 text-amber-900 border border-amber-200/90",
        success: "bg-emerald-50/90 text-emerald-800 border border-emerald-200/80",
        destructive: "bg-red-50/90 text-red-700 border border-red-200/80",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
