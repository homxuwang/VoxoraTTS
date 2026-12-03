"use client";

import * as React from "react";
import * as SliderPrimitive from "@radix-ui/react-slider";
import { cn } from "@/lib/utils";

interface SliderProps
  extends React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> {
  accent?: "teal" | "amber";
}

const Slider = React.forwardRef<
  React.ElementRef<typeof SliderPrimitive.Root>,
  SliderProps
>(({ className, accent = "teal", ...props }, ref) => (
  <SliderPrimitive.Root
    ref={ref}
    className={cn(
      "group relative flex w-full touch-none select-none items-center py-1 cursor-pointer",
      className
    )}
    {...props}
  >
    <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-[#e3e7e3] shadow-[inset_0_1px_2px_rgba(14,20,19,0.08)]">
      <SliderPrimitive.Range
        className={cn(
          "absolute h-full rounded-full transition-colors",
          accent === "amber"
            ? "bg-gradient-to-r from-amber-700 to-amber-500"
            : "bg-gradient-to-r from-teal-700 to-teal-500"
        )}
      />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb
      className={cn(
        "block h-4 w-4 rounded-full border-2 bg-white shadow-[0_1px_4px_rgba(14,20,19,0.22)] transition-all duration-150 hover:scale-110 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
        accent === "amber"
          ? "border-amber-800 hover:ring-4 hover:ring-amber-600/18 focus-visible:ring-4 focus-visible:ring-amber-700/25"
          : "border-[#0e1b1a] hover:ring-4 hover:ring-teal-600/15 focus-visible:ring-4 focus-visible:ring-teal-700/25"
      )}
    />
  </SliderPrimitive.Root>
));
Slider.displayName = SliderPrimitive.Root.displayName;

export { Slider };
