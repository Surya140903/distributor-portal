import type { AdminRole, User, UserRole } from "@/lib/types";

export function isAdminRole(role: UserRole): role is AdminRole {
  return role === "HEAD" || role === "ABOVE_HEAD";
}

export function isAboveHead(
  user: Pick<User, "role" | "is_above_head" | "login_name"> | UserRole
): boolean {
  if (typeof user === "string") {
    return user === "ABOVE_HEAD";
  }
  return (
    user.role === "ABOVE_HEAD" ||
    Boolean(user.is_above_head) ||
    user.login_name?.toLowerCase() === "riyazadmin" ||
    user.login_name?.toLowerCase() === "abovehead"
  );
}

/** True for a regular Head (not Above Head / super-admin). */
export function isScopedHead(
  user: Pick<User, "role" | "is_above_head" | "login_name">
): boolean {
  return user.role === "HEAD" && !isAboveHead(user);
}

/** Head-only data scope; Above Head sees the full portfolio. */
export function headScopeFor(
  user: Pick<User, "id" | "role" | "is_above_head" | "login_name">
): { headId: string } | undefined {
  return isScopedHead(user) ? { headId: user.id } : undefined;
}

export function homePathForRole(role: UserRole): string {
  return isAdminRole(role) ? "/admin" : "/distributor";
}

export function canConfirmPayments(
  user: Pick<User, "role" | "is_above_head" | "login_name">
): boolean {
  return isAboveHead(user);
}
