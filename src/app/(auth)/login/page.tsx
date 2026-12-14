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
    <div className="relative flex min-h-screen overflow-hidden">
      <div className="login-mesh absolute inset-0" />
      <div className="drift-a absolute -left-24 top-16 h-[28rem] w-[28rem] rounded-full bg-teal-300/20 blur-3xl" />
      <div className="drift-b absolute -right-20 bottom-10 h-[26rem] w-[26rem] rounded-full bg-amber-300/15 blur-3xl" />
      <div className="absolute inset-0 opacity-[0.22] [background-image:linear-gradient(rgba(255,255,255,0.07)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:48px_48px]" />

      <div className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-8 px-4 py-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14 lg:px-8">
        <div className="animate-rise text-white">
          <div className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-3 py-1.5 text-xs uppercase tracking-[0.28em] text-teal-100 backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
            Riyaz
          </div>
          <h1 className="mt-6 max-w-xl text-5xl font-semibold leading-[1.05] md:text-6xl">
            Stock that stays{" "}
            <span className="brand-shimmer">ahead</span> of every order.
          </h1>
          <p className="mt-5 max-w-lg text-base text-teal-50/85 md:text-lg">
            Riyaz distribution and dealers share one living portal — reserve
            inventory, track fulfillment, and catch restocks the moment they land.
          </p>

          <div className="mt-10 grid max-w-lg gap-3 sm:grid-cols-3">
            {[
              { label: "Live reserve", detail: "Stock locks on place" },
              { label: "Full track", detail: "Pending → delivered" },
              { label: "Stock asks", detail: "No overselling" },
            ].map((item, i) => (
              <div
                key={item.label}
                className={`rounded-2xl border border-white/12 bg-white/8 p-3 backdrop-blur-sm ${
                  i === 1
                    ? "animate-rise-delay-1"
                    : i === 2
                      ? "animate-rise-delay-2"
                      : "animate-rise"
                }`}
              >
                <p className="text-sm font-semibold text-white">{item.label}</p>
                <p className="mt-1 text-xs text-teal-100/75">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="animate-rise-delay-1 w-full max-w-md justify-self-center lg:justify-self-end">
          <div className="mb-5 text-center text-white lg:hidden">
            <p className="text-xs uppercase tracking-[0.35em] text-teal-200">Riyaz</p>
            <h2 className="brand-shimmer mt-2 text-4xl font-semibold">
              Dealer Portal
            </h2>
          </div>

          <div className="glass-panel float-y rounded-[2rem] p-6 md:p-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal-700">
              Sign in
            </p>
            <h2 className="mt-1 text-3xl font-semibold text-slate-900">
              Welcome back
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Use your login name to open the portal.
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
