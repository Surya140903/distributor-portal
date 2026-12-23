import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { SESSION_COOKIE } from "@/lib/session-constants";

type EdgeRole = "ABOVE_HEAD" | "HEAD" | "DISTRIBUTOR";

function secretKey() {
  const secret =
    process.env.SESSION_SECRET || "riyaz-dev-session-secret-change-me";
  return new TextEncoder().encode(secret);
}

function isAdminRole(role: EdgeRole) {
  return role === "HEAD" || role === "ABOVE_HEAD";
}

async function readSession(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (
      typeof payload.userId !== "string" ||
      (payload.role !== "ABOVE_HEAD" &&
        payload.role !== "HEAD" &&
        payload.role !== "DISTRIBUTOR")
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      role: payload.role as EdgeRole,
    };
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const session = await readSession(request);
  const isAuthRoute = path.startsWith("/login");
  const isAdminRoute = path.startsWith("/admin");
  const isDistributorRoute = path.startsWith("/distributor");
  const isProtected = isAdminRoute || isDistributorRoute;

  if (!session && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  if (session && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = isAdminRole(session.role) ? "/admin" : "/distributor";
    return NextResponse.redirect(url);
  }

  if (session && isAdminRoute && !isAdminRole(session.role)) {
    const url = request.nextUrl.clone();
    url.pathname = "/distributor";
    return NextResponse.redirect(url);
  }

  if (session && isDistributorRoute && session.role !== "DISTRIBUTOR") {
    const url = request.nextUrl.clone();
    url.pathname = "/admin";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots\\.txt|sitemap\\.xml|google.*\\.html|uploads/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|html)$).*)",
  ],
};
