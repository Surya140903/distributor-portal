import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { LoginForm } from "@/components/shared/login-form";
import { LoginVisualPanel } from "@/components/shared/login-visual";
import { ensureSeeded } from "@/lib/db/seed";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in",
  description: `Sign in to the ${SITE_NAME} dealer and distributor portal. Manage inventory, catalog orders, and fulfillment for CPVC, uPVC, SWR and plumbing fittings.`,
  alternates: { canonical: "/login" },
  openGraph: {
    title: `Sign in · ${SITE_NAME} Portal`,
    description: SITE_DESCRIPTION,
    url: "/login",
    images: [
      {
        url: "/brand/login-pipes-stack.jpg",
        width: 1280,
        height: 720,
        alt: `${SITE_NAME} dealer portal`,
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  try {
    await ensureSeeded();
  } catch {
    // Login UI still renders; sign-in action will surface DB errors if needed.
  }
  const params = await searchParams;

  return (
    <div className="flex min-h-screen flex-col bg-[#eef4f1] lg:flex-row">
      {/* Visual half */}
      <aside className="relative isolate flex min-h-[48vh] w-full flex-col justify-center overflow-hidden bg-[#031014] px-8 py-12 sm:px-12 sm:py-14 lg:min-h-screen lg:w-1/2 lg:px-14 lg:py-16 xl:px-20">
        <LoginVisualPanel />

        <div className="relative z-10 w-full max-w-xl text-white">
          <BrandLogo
            onDark
            priority
            imgClassName="h-10 w-auto max-w-[16rem] sm:h-12 sm:max-w-[18rem] xl:h-14 xl:max-w-[20rem]"
            className="w-fit"
          />
          <div className="mt-4 h-1 w-20 rounded-full bg-gradient-to-r from-teal-300 to-amber-300" />
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.3em] text-teal-200 sm:text-sm">
            {SITE_TAGLINE}
          </p>
          <h1 className="mt-5 max-w-md text-2xl font-semibold leading-snug text-white sm:text-3xl xl:text-[2rem] xl:leading-snug">
            Stock, order, and fulfill pipes &amp; fittings in one place.
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-teal-50/90 sm:text-lg">
            Live reserves for CPVC, uPVC, SWR and more — clear fulfillment for
            dealers and distributors.
          </p>
          <p className="mt-8 text-xs tracking-[0.2em] text-teal-100/65 sm:text-sm">
            CPVC · uPVC · SWR · Agri · Plumbing
          </p>
        </div>
      </aside>

      {/* Form half — fills the panel, less empty margin */}
      <main className="relative flex w-full flex-1 items-center justify-center px-6 py-12 sm:px-10 lg:w-1/2 lg:px-14 xl:px-20">
        <div className="login-fade w-full max-w-lg">
          <div className="mb-10">
            <BrandLogo
              priority
              imgClassName="h-10 w-auto max-w-[14rem] sm:h-11"
              className="w-fit"
            />
            <p className="mt-6 text-sm font-semibold uppercase tracking-[0.24em] text-teal-700">
              Sign in
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-fraunces)] text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
              Welcome back
            </h2>
            <p className="mt-3 text-base leading-relaxed text-slate-600 sm:text-lg">
              Enter your dealer credentials to open the portal.
            </p>
          </div>

          {params.error === "inactive" ? (
            <p
              className="mb-6 rounded-xl border border-red-200/80 bg-red-50 px-4 py-3 text-base text-red-700"
              role="alert"
            >
              Your account is inactive. Contact the Head.
            </p>
          ) : null}

          <Suspense
            fallback={
              <div className="space-y-5">
                <div className="h-16 animate-pulse rounded-xl bg-slate-200/80" />
                <div className="h-16 animate-pulse rounded-xl bg-slate-200/80" />
                <div className="h-14 animate-pulse rounded-xl bg-slate-200/80" />
              </div>
            }
          >
            <LoginForm size="lg" />
          </Suspense>

          <p className="mt-10 text-sm text-slate-500">
            Authorized dealers, distributors &amp; admins
          </p>
        </div>
      </main>
    </div>
  );
}
