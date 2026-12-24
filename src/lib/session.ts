import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  SESSION_IDLE_SECONDS,
  sessionCookieOptions,
} from "@/lib/session-constants";
import type { UserRole } from "@/lib/types";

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

function isWithinIdleWindow(iat: unknown) {
  if (typeof iat !== "number") return false;
  return Date.now() / 1000 - iat <= SESSION_IDLE_SECONDS;
}

export async function createSessionToken(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_IDLE_SECONDS}s`)
    .sign(secretKey());
}

export async function verifySessionToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (
      typeof payload.userId !== "string" ||
      typeof payload.loginName !== "string" ||
      !isUserRole(payload.role) ||
      !isWithinIdleWindow(payload.iat)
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
    ...sessionCookieOptions,
    maxAge: SESSION_IDLE_SECONDS,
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
