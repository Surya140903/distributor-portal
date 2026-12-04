import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost" | "outline";

const variants: Record<Variant, string> = {
  primary:
    "bg-gradient-to-b from-teal-500 to-teal-700 text-white hover:from-teal-400 hover:to-teal-600 disabled:from-teal-300 disabled:to-teal-400 shadow-md shadow-teal-900/15",
  secondary:
    "bg-gradient-to-b from-slate-800 to-slate-950 text-white hover:from-slate-700 hover:to-slate-900 disabled:from-slate-400 disabled:to-slate-500",
  danger:
    "bg-gradient-to-b from-red-500 to-red-700 text-white hover:from-red-400 hover:to-red-600 disabled:bg-red-300",
  ghost: "bg-transparent text-slate-700 hover:bg-teal-50 hover:text-teal-900",
  outline:
    "border border-teal-200/90 bg-white/90 text-teal-900 hover:border-teal-400 hover:bg-teal-50",
};

export function Button({
  className,
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition duration-200 disabled:cursor-not-allowed active:scale-[0.98]",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
