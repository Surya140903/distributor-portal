import Image from "next/image";
import { Package } from "lucide-react";
import { productImageUrl } from "@/lib/utils";
import { cn } from "@/lib/utils";

export function ProductImage({
  path,
  alt,
  className = "h-28 w-full",
}: {
  path: string | null | undefined;
  alt: string;
  className?: string;
}) {
  const url = productImageUrl(path);
  if (!url) {
    return (
      <div
        className={cn(
          "product-media flex items-center justify-center rounded-2xl bg-gradient-to-br from-teal-100 via-emerald-50 to-amber-50 text-teal-800/40",
          className
        )}
      >
        <Package className="h-10 w-10" />
      </div>
    );
  }
  return (
    <div
      className={cn(
        "product-media relative overflow-hidden rounded-2xl bg-slate-100",
        className
      )}
    >
      <Image src={url} alt={alt} fill className="object-cover" unoptimized />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/25 via-transparent to-transparent" />
    </div>
  );
}
