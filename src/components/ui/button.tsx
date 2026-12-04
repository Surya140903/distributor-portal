import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost" | "outline";

const variants: Record<Variant, string> = {
  primary:
    "bg-teal-700 text-white hover:bg-teal-800 disabled:bg-teal-400 shadow-md shadow-teal-900/10",
  secondary:
    "bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-400 shadow-md shadow-slate-900/10",
  danger: "bg-red-600 text-white hover:bg-red-700 disabled:bg-red-300",
  ghost: "bg-transparent text-slate-700 hover:bg-teal-50 hover:text-teal-900",
  outline:
    "border border-teal-200/80 bg-white/80 text-teal-900 hover:border-teal-400 hover:bg-teal-50",
};

export function Button({
  className,
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition duration-200 disabled:cursor-not-allowed active:scale-[0.98]",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
