import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/session-constants";
import type { UserRole } from "@/lib/types";

const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

const VALID_ROLES: UserRole[] = ["ABOVE_HEAD", "HEAD", "DISTRIBUTOR"];

export type SessionPayload = {
  userId: string;
  loginName: string;
  role: UserRole;
};

function secretKey() {
  const secret =
    process.env.SESSION_SECRET || "riyaz-dev-session-secret-change-me";
  return new TextEncoder().encode(secret);
}

function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && VALID_ROLES.includes(value as UserRole);
}

export async function createSessionToken(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secretKey());
}

export async function verifySessionToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (
      typeof payload.userId !== "string" ||
      typeof payload.loginName !== "string" ||
      !isUserRole(payload.role)
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      loginName: payload.loginName,
      role: payload.role,
    } satisfies SessionPayload;
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload) {
  const token = await createSessionToken(payload);
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function getSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}
