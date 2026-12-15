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

export function homePathForRole(role: UserRole): string {
  return isAdminRole(role) ? "/admin" : "/distributor";
}

export function canConfirmPayments(
  user: Pick<User, "role" | "is_above_head" | "login_name">
): boolean {
  return isAboveHead(user);
}
