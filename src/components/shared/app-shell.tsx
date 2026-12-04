import { Sidebar } from "@/components/shared/sidebar";
import { MobileNav } from "@/components/shared/mobile-nav";

export function AppShell({
  role,
  name,
  unread,
  children,
}: {
  role: "admin" | "distributor";
  name: string;
  unread: number;
  children: React.ReactNode;
}) {
  return (
    <div className="app-canvas flex min-h-screen">
      <div className="hidden md:fixed md:inset-y-0 md:flex md:w-72">
        <Sidebar role={role} name={name} unread={unread} />
      </div>
      <div className="flex min-h-screen flex-1 flex-col md:pl-72">
        <header className="sticky top-0 z-30 border-b border-white/50 bg-white/70 px-4 py-4 backdrop-blur-xl md:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="animate-rise">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal-700">
                Riyaz Portal
              </p>
              <h2 className="mt-0.5 text-xl font-semibold text-slate-900 md:text-2xl">
                {role === "admin" ? "Head Command Center" : "Ordering Desk"}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden rounded-full border border-teal-100 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800 sm:inline">
                {name}
              </span>
              {unread > 0 ? (
                <span className="rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-slate-900 shadow-sm shadow-amber-500/30">
                  {unread} new
                </span>
              ) : null}
            </div>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 pb-24 md:px-8 md:pb-10">{children}</main>
      </div>
      <MobileNav role={role} />
    </div>
  );
}
