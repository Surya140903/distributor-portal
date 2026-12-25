import {
  SITE_DESCRIPTION,
  SITE_LOGO,
  SITE_NAME,
  SITE_TAGLINE,
  getSiteUrl,
} from "@/lib/site";

export function HomeJsonLd() {
  const base = getSiteUrl();

  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${base}/#organization`,
        name: SITE_NAME,
        url: base,
        logo: `${base}${SITE_LOGO}`,
        description: SITE_DESCRIPTION,
        slogan: SITE_TAGLINE,
      },
      {
        "@type": "WebSite",
        "@id": `${base}/#website`,
        url: base,
        name: `${SITE_NAME} ${SITE_TAGLINE}`,
        description: SITE_DESCRIPTION,
        publisher: { "@id": `${base}/#organization` },
        inLanguage: "en-IN",
        potentialAction: {
          "@type": "EntryPoint",
          urlTemplate: `${base}/login`,
          actionPlatform: [
            "http://schema.org/DesktopWebPlatform",
            "http://schema.org/MobileWebPlatform",
          ],
        },
      },
      {
        "@type": "WebPage",
        "@id": `${base}/#webpage`,
        url: base,
        name: `${SITE_NAME} ${SITE_TAGLINE}`,
        isPartOf: { "@id": `${base}/#website` },
        about: { "@id": `${base}/#organization` },
        description: SITE_DESCRIPTION,
        primaryImageOfPage: {
          "@type": "ImageObject",
          url: `${base}/brand/og-share.jpg`,
        },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
