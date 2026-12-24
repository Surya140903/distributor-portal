import { NextResponse, type NextRequest } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import {
  SESSION_COOKIE,
  SESSION_IDLE_SECONDS,
  sessionCookieOptions,
} from "@/lib/session-constants";

type EdgeRole = "ABOVE_HEAD" | "HEAD" | "DISTRIBUTOR";

type EdgeSession = {
  userId: string;
  loginName: string;
  role: EdgeRole;
};

function secretKey() {
  const secret =
    process.env.SESSION_SECRET || "riyaz-dev-session-secret-change-me";
  return new TextEncoder().encode(secret);
}

function isAdminRole(role: EdgeRole) {
  return role === "HEAD" || role === "ABOVE_HEAD";
}

function isWithinIdleWindow(iat: unknown) {
  if (typeof iat !== "number") return false;
  return Date.now() / 1000 - iat <= SESSION_IDLE_SECONDS;
}

function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    ...sessionCookieOptions,
    maxAge: 0,
  });
  return response;
}

async function mintSessionToken(session: EdgeSession) {
  return new SignJWT(session)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_IDLE_SECONDS}s`)
    .sign(secretKey());
}

async function attachRefreshedSession(
  response: NextResponse,
  session: EdgeSession
) {
  const token = await mintSessionToken(session);
  response.cookies.set(SESSION_COOKIE, token, {
    ...sessionCookieOptions,
    maxAge: SESSION_IDLE_SECONDS,
  });
  return response;
}

async function readSession(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (
      typeof payload.userId !== "string" ||
      typeof payload.loginName !== "string" ||
      (payload.role !== "ABOVE_HEAD" &&
        payload.role !== "HEAD" &&
        payload.role !== "DISTRIBUTOR") ||
      !isWithinIdleWindow(payload.iat)
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      loginName: payload.loginName,
      role: payload.role as EdgeRole,
    } satisfies EdgeSession;
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const hadCookie = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const session = await readSession(request);
  const isAuthRoute = path.startsWith("/login");
  const isAdminRoute = path.startsWith("/admin");
  const isDistributorRoute = path.startsWith("/distributor");
  const isProtected = isAdminRoute || isDistributorRoute;

  if (!session && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    const response = NextResponse.redirect(url);
    return hadCookie ? clearSessionCookie(response) : response;
  }

  if (!session && hadCookie && isAuthRoute) {
    return clearSessionCookie(NextResponse.next());
  }

  if (session && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = isAdminRole(session.role) ? "/admin" : "/distributor";
    return attachRefreshedSession(NextResponse.redirect(url), session);
  }

  if (session && isAdminRoute && !isAdminRole(session.role)) {
    const url = request.nextUrl.clone();
    url.pathname = "/distributor";
    return attachRefreshedSession(NextResponse.redirect(url), session);
  }

  if (session && isDistributorRoute && session.role !== "DISTRIBUTOR") {
    const url = request.nextUrl.clone();
    url.pathname = "/admin";
    return attachRefreshedSession(NextResponse.redirect(url), session);
  }

  if (session) {
    return attachRefreshedSession(NextResponse.next(), session);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots\\.txt|sitemap\\.xml|google.*\\.html|uploads/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|html)$).*)",
  ],
};
