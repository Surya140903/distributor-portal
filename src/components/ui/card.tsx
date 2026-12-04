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
        "rounded-[1.35rem] border border-[var(--line)] bg-white/92 p-5 shadow-[var(--shadow)] backdrop-blur-sm",
        className
      )}
    >
      {children}
    </div>
  );
}
