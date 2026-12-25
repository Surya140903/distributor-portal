import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/shared/brand-logo";
import { HomeJsonLd } from "@/components/shared/json-ld";
import { ensureSeeded } from "@/lib/db/seed";
import { findUserById } from "@/lib/db/queries";
import { homePathForRole } from "@/lib/roles";
import { getSession } from "@/lib/session";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
} from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    absolute: `${SITE_NAME} ${SITE_TAGLINE} · CPVC, uPVC & Plumbing Online`,
  },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    title: `${SITE_NAME} ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    url: "/",
  },
};

const CATEGORIES = [
  {
    title: "CPVC systems",
    copy: "Hot & cold plumbing lines with reliable fittings stock.",
    image: "/brand/section-cpvc-hero-hd.jpg",
  },
  {
    title: "uPVC & pressure",
    copy: "Pressure piping and brass-ready joints for field installs.",
    image: "/brand/section-upvc-hd.jpg",
  },
  {
    title: "SWR drainage",
    copy: "Soil, waste and rainwater ranges ready to fulfill.",
    image: "/brand/section-swr-hd.jpg",
  },
  {
    title: "Agri & UGD",
    copy: "Agriculture and underground drainage product lines.",
    image: "/brand/section-agri-hd.jpg",
  },
] as const;

export default async function HomePage() {
  // Soft-fail seeding so crawlers still receive indexable HTML if DB is cold.
  try {
    await ensureSeeded();
  } catch {
    // Public marketing page remains available without seed.
  }

  const session = await getSession();
  if (session) {
    try {
      const user = await findUserById(session.userId);
      redirect(homePathForRole(user?.role ?? "DISTRIBUTOR"));
    } catch {
      redirect(homePathForRole("DISTRIBUTOR"));
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#031014] text-white">
      <HomeJsonLd />

      <div className="absolute inset-0">
        <Image
          src="/brand/login-hero-warehouse.jpg"
          alt="Universal Pipes distribution warehouse with plumbing pipe stock"
          fill
          priority
          quality={90}
          className="object-cover object-center"
          sizes="100vw"
        />
        <div className="login-pipe-veil absolute inset-0" />
      </div>

      <div className="drift-a pointer-events-none absolute -left-24 top-10 h-[24rem] w-[24rem] rounded-full bg-teal-400/18 blur-3xl" />
      <div className="drift-b pointer-events-none absolute -right-16 bottom-0 h-[22rem] w-[22rem] rounded-full bg-amber-400/12 blur-3xl" />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 py-8 sm:px-8 lg:py-10">
        <header className="animate-rise flex items-center justify-between gap-4">
          <div>
            <BrandLogo
              onDark
              priority
              imgClassName="h-8 w-auto max-w-[12rem] sm:h-10 sm:max-w-[15rem]"
              className="w-fit"
            />
            <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-teal-200/90">
              {SITE_TAGLINE}
            </p>
          </div>
          <Link
            href="/login"
            className="btn-press rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-teal-950 shadow-lg shadow-black/25 transition hover:bg-teal-50"
          >
            Sign in
          </Link>
        </header>

        <section className="animate-rise-delay-1 flex flex-1 flex-col justify-center py-14 lg:py-20">
          <h1 className="max-w-3xl font-[family-name:var(--font-fraunces)] text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
            The online portal for{" "}
            <span className="brand-shimmer">Universal Pipes</span> dealers
            and distributors.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-teal-50/85 sm:text-lg">
            Check live reserves, place catalog orders, and track fulfillment
            for CPVC, uPVC, SWR, agri and plumbing fittings — in one secure
            workspace.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className="btn-press inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-teal-500 to-teal-700 px-6 py-3 text-[15px] font-semibold text-white shadow-lg shadow-teal-950/40 transition hover:from-teal-400 hover:to-teal-600"
            >
              Enter dealer portal
            </Link>
            <p className="text-sm text-teal-100/60">
              Authorized dealers · Heads · Admins
            </p>
          </div>
        </section>

        <section
          aria-labelledby="ranges-heading"
          className="animate-rise-delay-2 pb-10"
        >
          <h2
            id="ranges-heading"
            className="text-sm font-semibold uppercase tracking-[0.22em] text-teal-200/80"
          >
            Product ranges online
          </h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORIES.map((item) => (
              <li
                key={item.title}
                className="group relative overflow-hidden rounded-2xl"
              >
                <div className="relative aspect-[4/5] overflow-hidden">
                  <Image
                    src={item.image}
                    alt={`${item.title} — Universal Pipes catalog`}
                    fill
                    quality={88}
                    className="object-cover object-center transition duration-500 group-hover:scale-[1.04]"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#031014]/95 via-[#031014]/35 to-transparent" />
                </div>
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <p className="font-[family-name:var(--font-fraunces)] text-lg font-semibold">
                    {item.title}
                  </p>
                  <p className="mt-1 text-sm leading-snug text-teal-50/75">
                    {item.copy}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <footer className="border-t border-white/10 py-6 text-center text-xs tracking-wide text-teal-100/50">
          © {new Date().getFullYear()} {SITE_NAME} · Dealer & distributor
          ordering portal
        </footer>
      </div>
    </main>
  );
}
