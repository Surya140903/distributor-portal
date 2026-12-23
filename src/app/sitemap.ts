import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl();
  const lastModified = new Date();

  return [
    {
      url: base,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
      images: [`${base}/brand/og-share.jpg`],
    },
    {
      url: `${base}/login`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
      images: [
        `${base}/brand/login-hero-warehouse.jpg`,
        `${base}/brand/cover-hero-hd.jpg`,
      ],
    },
  ];
}
