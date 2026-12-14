import type { AdminRole, User, UserRole } from "@/lib/types";

export function isAdminRole(role: UserRole): role is AdminRole {
  return role === "HEAD" || role === "ABOVE_HEAD";
}

export function isAboveHead(role: UserRole): boolean {
  return role === "ABOVE_HEAD";
}

export function homePathForRole(role: UserRole): string {
  return isAdminRole(role) ? "/admin" : "/distributor";
}

export function canConfirmPayments(user: Pick<User, "role">): boolean {
  return user.role === "ABOVE_HEAD";
}
