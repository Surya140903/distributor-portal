import { Sidebar } from "@/components/shared/sidebar";
import { MobileNav } from "@/components/shared/mobile-nav";
import { HeaderNotifications } from "@/components/shared/header-notifications";
import { BrandLogo } from "@/components/shared/brand-logo";
import type { Notification, UserRole } from "@/lib/types";

export function AppShell({
  role,
  userRole,
  canManagePayments,
  name,
  unread,
  notifications = [],
  children,
}: {
  role: "admin" | "distributor";
  userRole?: UserRole;
  canManagePayments?: boolean;
  name: string;
  unread: number;
  notifications?: Notification[];
  children: React.ReactNode;
}) {
  const portalLabel =
    canManagePayments || userRole === "ABOVE_HEAD"
      ? "Admin"
      : role === "admin"
        ? "Distributor"
        : "Dealer";

  const notificationRole: UserRole =
    userRole ?? (role === "admin" ? "HEAD" : "DISTRIBUTOR");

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
        <header className="sticky top-0 z-30 border-b border-teal-900/5 bg-white px-4 py-3.5 shadow-[0_8px_30px_rgba(10,40,35,0.04)] md:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <BrandLogo
                  imgClassName="h-6 w-auto max-w-[9.5rem] sm:h-7 sm:max-w-[11rem]"
                  className="min-w-0"
                />
                <span className="hidden text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-700 sm:inline">
                  · {portalLabel}
                </span>
              </div>
              <h2 className="mt-1 truncate font-[family-name:var(--font-fraunces)] text-lg font-semibold text-slate-900 md:text-xl">
                {role === "admin" ? "Command Center" : "Ordering Desk"}
              </h2>
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <HeaderNotifications
                notifications={notifications}
                unread={unread}
                role={notificationRole}
              />
              <div
                className="flex items-center gap-2 rounded-full py-0.5 pl-0.5 pr-2 sm:pr-2.5"
                title={name}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-700 text-sm font-semibold text-white shadow-sm"
                  aria-hidden
                >
                  {(name.trim().charAt(0) || "?").toUpperCase()}
                </span>
                <span className="hidden max-w-[10rem] truncate text-sm font-medium text-slate-700 sm:inline">
                  {name}
                </span>
              </div>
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
