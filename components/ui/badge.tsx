import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium tracking-tight transition-colors",
  {
    variants: {
      variant: {
        default: "bg-stone-900 text-stone-50",
        secondary: "bg-stone-100 text-stone-700 border border-stone-200/80",
        free: "bg-teal-50 text-teal-800 border border-teal-200/70",
        pro: "bg-amber-50 text-amber-800 border border-amber-200/80",
        success: "bg-emerald-50 text-emerald-800 border border-emerald-200/70",
        destructive: "bg-red-50 text-red-700 border border-red-200/70",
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
