import { Sidebar } from "@/components/shared/sidebar";
import { MobileNav } from "@/components/shared/mobile-nav";
import type { UserRole } from "@/lib/types";

export function AppShell({
  role,
  userRole,
  canManagePayments,
  name,
  unread,
  children,
}: {
  role: "admin" | "distributor";
  userRole?: UserRole;
  canManagePayments?: boolean;
  name: string;
  unread: number;
  children: React.ReactNode;
}) {
  const portalLabel =
    canManagePayments || userRole === "ABOVE_HEAD"
      ? "Above Head"
      : role === "admin"
        ? "Distributor"
        : "Dealer";

  return (
    <div className="app-canvas flex min-h-screen">
      <div className="hidden md:fixed md:inset-y-0 md:flex md:w-72">
        <Sidebar
          role={role}
          userRole={userRole}
          canManagePayments={canManagePayments}
          name={name}
          unread={unread}
        />
      </div>
      <div className="flex min-h-screen flex-1 flex-col md:pl-72">
        <header className="sticky top-0 z-30 border-b border-teal-900/5 bg-white/70 px-4 py-3.5 shadow-[0_8px_30px_rgba(10,40,35,0.04)] backdrop-blur-xl md:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="animate-rise min-w-0">
              <div className="flex items-center gap-2">
                <span className="hidden h-2 w-2 rounded-full bg-teal-500 shadow-[0_0_0_3px_rgba(20,184,166,0.25)] sm:inline-block" />
                <p className="truncate text-[11px] font-semibold uppercase tracking-[0.24em] text-teal-700">
                  Universal Pipes · {portalLabel}
                </p>
              </div>
              <h2 className="mt-0.5 truncate font-[family-name:var(--font-fraunces)] text-lg font-semibold text-slate-900 md:text-xl">
                {role === "admin" ? "Command Center" : "Ordering Desk"}
              </h2>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden max-w-[11rem] truncate rounded-xl border border-teal-100/90 bg-gradient-to-r from-teal-50 to-white px-3 py-1.5 text-xs font-medium text-teal-900 shadow-sm sm:inline">
                {name}
              </span>
              {unread > 0 ? (
                <span className="rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-sm shadow-amber-900/10">
                  {unread} new
                </span>
              ) : null}
            </div>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 pb-24 md:px-8 md:pb-10">{children}</main>
      </div>
      <MobileNav
        role={role}
        userRole={userRole}
        canManagePayments={canManagePayments}
        unread={unread}
      />
    </div>
  );
}
