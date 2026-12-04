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

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="absolute inset-0 bg-[linear-gradient(145deg,#042f2e_0%,#0f766e_42%,#134e4a_78%,#022c22_100%)]" />
      <div className="glow-orb absolute -left-16 top-10 h-72 w-72 rounded-full bg-teal-300/25 blur-3xl" />
      <div
        className="glow-orb absolute -right-10 bottom-0 h-80 w-80 rounded-full bg-amber-300/20 blur-3xl"
        style={{ animationDelay: "1.5s" }}
      />
      <div className="absolute inset-0 opacity-25 [background-image:radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.28)_1px,transparent_0)] [background-size:28px_28px]" />

      <div className="relative z-10 grid w-full max-w-5xl items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="animate-rise hidden text-white lg:block">
          <p className="text-xs uppercase tracking-[0.35em] text-teal-200">Riyaz</p>
          <h1 className="mt-4 max-w-lg text-5xl font-semibold leading-tight">
            Inventory that moves with your distributors.
          </h1>
          <p className="mt-4 max-w-md text-base text-teal-50/85">
            One portal for Head and Distributors — stock, orders, and alerts in a
            single calm workspace.
          </p>
          <div className="mt-8 flex gap-3 text-sm text-teal-100/80">
            <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur">
              Live stock reserve
            </span>
            <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur">
              Order tracking
            </span>
          </div>
        </div>

        <div className="animate-rise-delay-1 w-full max-w-md justify-self-center lg:justify-self-end">
          <div className="mb-6 text-center text-white lg:hidden">
            <p className="text-xs uppercase tracking-[0.35em] text-teal-200">Riyaz</p>
            <h1 className="brand-shimmer mt-3 text-4xl font-semibold">
              Distributor Portal
            </h1>
          </div>

          <div className="glass-panel rounded-[28px] p-6 md:p-7">
            <h2 className="text-2xl font-semibold text-slate-900">Welcome back</h2>
            <p className="mt-1 text-sm text-slate-600">
              Sign in with your login name to continue.
            </p>
            {params.error === "inactive" ? (
              <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
                Your account is inactive. Contact the Head.
              </p>
            ) : null}
            <div className="mt-5">
              <LoginForm />
            </div>
            <div className="mt-5 rounded-2xl border border-teal-100 bg-teal-50/70 px-3 py-3 text-xs text-teal-900">
              <p className="font-semibold">Demo accounts</p>
              <p className="mt-1">
                Head: <code>head</code> / <code>Head@123</code>
              </p>
              <p>
                Distributor: <code>dist1</code> / <code>Dist@123</code>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
