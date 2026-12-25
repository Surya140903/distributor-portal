/**
 * Canonical public origin for SEO (sitemap, robots, Open Graph, JSON-LD).
 * Set NEXT_PUBLIC_SITE_URL in production to your custom domain or stable host.
 */
export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/$/, "");

  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel.replace(/\/$/, "")}`;

  const render = process.env.RENDER_EXTERNAL_URL?.trim();
  if (render) return render.replace(/\/$/, "");

  // Canonical custom domain for this project (Vercel production).
  if (process.env.NODE_ENV === "production") {
    return "https://dealersportal.universalpipes.online";
  }

  return "http://localhost:3000";
}

export const SITE_NAME = "Universal Pipes";
export const SITE_TAGLINE = "Dealer & Distributor Portal";

/** Full horizontal logo (icon + wordmark). */
export const SITE_LOGO = "/brand/universal-pipes-logo.png";
/** Square UP pipe mark for favicons / compact UI. */
export const SITE_LOGO_MARK = "/brand/universal-pipes-mark.png";


export const SITE_DESCRIPTION =
  "Universal Pipes dealer and distributor portal for CPVC, uPVC, SWR, agri and plumbing fittings — live inventory, catalog ordering, and fulfillment.";

export const SITE_KEYWORDS = [
  "Universal Pipes",
  "Universal Pipes Dealer Portal",
  "Universal Pipes Distributor Portal",
  "Universal Pipes Online",
  "CPVC pipes",
  "uPVC fittings",
  "SWR pipes",
  "plumbing distributor portal",
  "pipe dealer login",
  "pipe fittings wholesale",
] as const;
