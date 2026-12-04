import { cn } from "@/lib/utils";

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[var(--line)] bg-white/90 p-5 shadow-[var(--shadow)] backdrop-blur-sm",
        className
      )}
    >
      {children}
    </div>
  );
}
