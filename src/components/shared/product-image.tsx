import Image from "next/image";
import { Package } from "lucide-react";
import { productImageUrl } from "@/lib/utils";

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
        className={`flex items-center justify-center rounded-2xl bg-gradient-to-br from-teal-50 via-slate-50 to-amber-50 text-teal-700/50 ${className}`}
      >
        <Package className="h-9 w-9" />
      </div>
    );
  }
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-slate-100 ${className}`}>
      <Image src={url} alt={alt} fill className="object-cover" unoptimized />
    </div>
  );
}
