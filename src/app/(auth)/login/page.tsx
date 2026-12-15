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
    <div className="relative flex min-h-screen overflow-hidden bg-[#04151a]">
      {/* Full-bleed pipe catalog visual */}
      <div className="absolute inset-0">
        <Image
          src="/brand/cover-hero.jpg"
          alt="Pipes and fittings catalog"
          fill
          priority
          className="object-cover object-center"
          sizes="100vw"
        />
        <div className="login-pipe-veil absolute inset-0" />
        <div className="absolute inset-0 opacity-[0.18] [background-image:linear-gradient(rgba(255,255,255,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:44px_44px]" />
      </div>

      <div className="drift-a pointer-events-none absolute -left-24 top-10 h-[26rem] w-[26rem] rounded-full bg-teal-400/15 blur-3xl" />
      <div className="drift-b pointer-events-none absolute -right-16 bottom-0 h-[24rem] w-[24rem] rounded-full bg-amber-400/10 blur-3xl" />

      <div className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-[1.2fr_0.8fr] lg:gap-14 lg:px-8">
        <div className="animate-rise text-white">
          <p className="font-[family-name:var(--font-fraunces)] text-5xl font-semibold tracking-tight text-white md:text-6xl lg:text-7xl">
            Universal Pipes
          </p>
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.32em] text-teal-200/90">
            Dealer Portal · Pipes · Fittings
          </p>
          <h1 className="mt-6 max-w-xl text-3xl font-semibold leading-tight text-white md:text-4xl">
            CPVC, uPVC &amp; SWR stock for{" "}
            <span className="brand-shimmer">every dealer order</span>.
          </h1>
          <p className="mt-4 max-w-lg text-base text-teal-50/85 md:text-lg">
            Order elbows, couplers, valves, and pipe sizes from one catalog —
            live reserves, clear fulfillment, no overselling.
          </p>

          <div className="mt-8 flex flex-wrap gap-2">
            {[
              "CPVC Gold",
              "uPVC Gold",
              "SWR drainage",
              "Agri & UGD",
              "PTMT taps",
            ].map((label, i) => (
              <span
                key={label}
                className={`rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-teal-50 backdrop-blur-sm ${
                  i === 1
                    ? "animate-rise-delay-1"
                    : i === 2
                      ? "animate-rise-delay-2"
                      : "animate-rise"
                }`}
              >
                {label}
              </span>
            ))}
          </div>

          <div className="mt-8 hidden overflow-hidden rounded-2xl border border-white/15 shadow-2xl shadow-black/30 lg:block">
            <div className="relative h-44 w-full">
              <Image
                src="/brand/section-cpvc-hero.jpg"
                alt="CPVC pipes and fittings"
                fill
                className="object-cover"
                sizes="560px"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#04151a]/80 via-transparent to-transparent" />
              <p className="absolute bottom-3 left-4 text-sm font-medium text-white">
                Hot &amp; cold CPVC systems · sizes ½″ to 6″
              </p>
            </div>
          </div>
        </div>

        <div className="animate-rise-delay-1 w-full max-w-md justify-self-center lg:justify-self-end">
          <div className="mb-5 text-center text-white lg:hidden">
            <p className="font-[family-name:var(--font-fraunces)] text-4xl font-semibold">
              Universal Pipes
            </p>
            <p className="mt-1 text-xs uppercase tracking-[0.28em] text-teal-200">
              Dealer portal · pipes &amp; fittings
            </p>
          </div>

          <div className="glass-panel float-y rounded-[2rem] p-6 md:p-8">
            <div className="mb-4 overflow-hidden rounded-xl">
              <div className="relative h-28 w-full">
                <Image
                  src="/brand/section-upvc.jpg"
                  alt="uPVC plumbing range"
                  fill
                  className="object-cover"
                  sizes="400px"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/50 to-transparent" />
                <p className="absolute bottom-2 left-3 text-xs font-medium text-white">
                  Plumbing range ready to order
                </p>
              </div>
            </div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal-700">
              Sign in
            </p>
            <h2 className="mt-1 text-3xl font-semibold text-slate-900">
              Welcome back
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Open your pipe &amp; fittings dealer portal.
            </p>
            {params.error === "inactive" ? (
              <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                Your account is inactive. Contact the Head.
              </p>
            ) : null}
            <div className="mt-6">
              <Suspense
                fallback={
                  <div className="h-40 animate-pulse rounded-xl bg-slate-100" />
                }
              >
                <LoginForm />
              </Suspense>
            </div>
            {showDemo ? (
              <div className="mt-5 rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50 to-amber-50/60 px-4 py-3 text-xs text-teal-950">
                <p className="font-semibold">Demo accounts</p>
                <p className="mt-1.5">
                  Above Head:{" "}
                  <code className="rounded bg-white/80 px-1">abovehead</code> /{" "}
                  <code className="rounded bg-white/80 px-1">Above@123</code>
                </p>
                <p className="mt-1">
                  Head: <code className="rounded bg-white/80 px-1">head</code> /{" "}
                  <code className="rounded bg-white/80 px-1">Head@123</code>
                </p>
                <p className="mt-1">
                  Dealer:{" "}
                  <code className="rounded bg-white/80 px-1">dist1</code> /{" "}
                  <code className="rounded bg-white/80 px-1">Dist@123</code>
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
