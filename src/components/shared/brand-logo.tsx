import Image from "next/image";
import { SITE_LOGO, SITE_LOGO_MARK, SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";

type BrandLogoProps = {
  /** Full wordmark or compact UP mark. */
  variant?: "full" | "mark";
  /** White plate behind logo — use on dark backgrounds (logo text is black). */
  onDark?: boolean;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
};

const SIZES = {
  full: { width: 488, height: 99 },
  mark: { width: 107, height: 107 },
} as const;

/**
 * Official Universal Pipes logo. Prefer this over text "UP" badges.
 */
export function BrandLogo({
  variant = "full",
  onDark = false,
  className,
  imgClassName,
  priority = false,
}: BrandLogoProps) {
  const src = variant === "mark" ? SITE_LOGO_MARK : SITE_LOGO;
  const { width, height } = SIZES[variant];

  const image = (
    <Image
      src={src}
      alt={SITE_NAME}
      width={width}
      height={height}
      priority={priority}
      className={cn(
        variant === "full" ? "h-8 w-auto sm:h-9" : "h-10 w-10",
        imgClassName
      )}
    />
  );

  if (!onDark) {
    return <span className={cn("inline-flex items-center", className)}>{image}</span>;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-xl bg-white px-2.5 py-1.5 shadow-sm ring-1 ring-black/5",
        className
      )}
    >
      {image}
    </span>
  );
}
