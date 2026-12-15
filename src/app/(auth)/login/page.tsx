import Image from "next/image";
import { Suspense } from "react";
import { LoginForm } from "@/components/shared/login-form";
import { ensureSeeded } from "@/lib/db/seed";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await ensureSeeded();
  const params = await searchParams;
  const showDemo = process.env.NEXT_PUBLIC_HIDE_DEMO_CREDENTIALS !== "true";

  return (
    <div className="relative flex min-h-screen overflow-hidden bg-[#031014]">
      <div className="absolute inset-0">
        <Image
          src="/brand/cover-hero.jpg"
          alt="Universal Pipes catalog — pipes and fittings"
          fill
          priority
          className="object-cover object-center scale-105 login-hero-zoom"
          sizes="100vw"
        />
        <div className="login-pipe-veil absolute inset-0" />
        <div className="absolute inset-0 opacity-[0.12] mix-blend-overlay [background-image:linear-gradient(rgba(255,255,255,0.07)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:48px_48px]" />
      </div>

      <div className="drift-a pointer-events-none absolute -left-28 top-0 h-[28rem] w-[28rem] rounded-full bg-teal-400/20 blur-3xl" />
      <div className="drift-b pointer-events-none absolute -right-20 bottom-[-4rem] h-[26rem] w-[26rem] rounded-full bg-amber-400/12 blur-3xl" />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-12 px-5 py-12 sm:px-8 lg:flex-row lg:items-center lg:gap-16 lg:py-16">
        {/* Brand / story — one job: name the portal */}
        <div className="animate-rise hidden min-w-0 flex-1 text-white lg:block">
          <p className="font-[family-name:var(--font-fraunces)] text-6xl font-semibold tracking-tight text-white xl:text-7xl">
            Universal Pipes
          </p>
          <div className="mt-4 h-1 w-24 origin-left rounded-full bg-gradient-to-r from-teal-300 via-amber-300 to-transparent animate-rise-delay-1" />
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.34em] text-teal-200/90">
            Dealer Portal
          </p>
          <h1 className="mt-6 max-w-lg text-3xl font-semibold leading-snug text-white xl:text-4xl">
            Stock, order, and fulfill{" "}
            <span className="brand-shimmer">pipes &amp; fittings</span> in one
            place.
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-teal-50/80 xl:text-lg">
            Live reserves for CPVC, uPVC, SWR and more — clear fulfillment, no
            overselling.
          </p>
        </div>

        {/* Sign-in — interaction surface */}
        <div className="animate-rise-delay-1 w-full max-w-[26rem] self-center lg:shrink-0 lg:self-auto">
          <div className="mb-8 text-center text-white lg:hidden">
            <p className="font-[family-name:var(--font-fraunces)] text-4xl font-semibold tracking-tight sm:text-5xl">
              Universal Pipes
            </p>
            <div className="mx-auto mt-3 h-0.5 w-16 rounded-full bg-gradient-to-r from-teal-300 to-amber-300" />
            <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.3em] text-teal-200">
              Dealer portal
            </p>
          </div>

          <div className="login-panel rounded-[1.75rem] p-6 sm:p-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal-700">
                  Sign in
                </p>
                <h2 className="mt-1.5 text-2xl font-semibold text-slate-900 sm:text-3xl">
                  Welcome back
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Enter your dealer credentials to open the portal.
                </p>
              </div>
              <div
                className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-teal-800 text-sm font-bold text-white shadow-lg shadow-teal-900/20 sm:flex"
                aria-hidden
              >
                UP
              </div>
            </div>

            {params.error === "inactive" ? (
              <p
                className="mt-5 rounded-xl border border-red-200/80 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                role="alert"
              >
                Your account is inactive. Contact the Head.
              </p>
            ) : null}

            <div className="mt-6">
              <Suspense
                fallback={
                  <div className="space-y-4">
                    <div className="h-[4.25rem] animate-pulse rounded-xl bg-slate-100" />
                    <div className="h-[4.25rem] animate-pulse rounded-xl bg-slate-100" />
                    <div className="h-11 animate-pulse rounded-xl bg-slate-100" />
                  </div>
                }
              >
                <LoginForm />
              </Suspense>
            </div>

            {showDemo ? (
              <details className="login-demo mt-6 group">
                <summary className="cursor-pointer list-none text-xs font-semibold text-teal-800 outline-none transition hover:text-teal-950 [&::-webkit-details-marker]:hidden">
                  <span className="inline-flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-md bg-teal-100 text-[10px] text-teal-700 transition group-open:rotate-90">
                      ›
                    </span>
                    Demo accounts
                  </span>
                </summary>
                <div className="mt-3 space-y-2 rounded-xl border border-teal-100/90 bg-gradient-to-br from-teal-50/90 to-amber-50/50 px-3.5 py-3 text-xs text-teal-950">
                  {(
                    [
                      ["Above Head", "abovehead", "Above@123"],
                      ["Head", "head", "Head@123"],
                      ["Dealer", "dist1", "Dist@123"],
                    ] as const
                  ).map(([role, user, pass]) => (
                    <p key={role} className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                      <span className="min-w-[5.5rem] font-semibold text-teal-900">
                        {role}
                      </span>
                      <code className="rounded-md bg-white/90 px-1.5 py-0.5 font-mono text-[11px] text-slate-800 shadow-sm">
                        {user}
                      </code>
                      <span className="text-teal-600/70">/</span>
                      <code className="rounded-md bg-white/90 px-1.5 py-0.5 font-mono text-[11px] text-slate-800 shadow-sm">
                        {pass}
                      </code>
                    </p>
                  ))}
                </div>
              </details>
            ) : null}
          </div>

          <p className="mt-5 text-center text-[11px] tracking-wide text-teal-100/55">
            CPVC · uPVC · SWR · Agri · Plumbing
          </p>
        </div>
      </div>
    </div>
  );
}
