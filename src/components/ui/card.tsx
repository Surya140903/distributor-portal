import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";

export function Card({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-[1.35rem] border border-[var(--line)] bg-white/92 p-5 shadow-[var(--shadow)] backdrop-blur-sm",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
