import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { SESSION_COOKIE } from "@/lib/session-constants";

function secretKey() {
  const secret =
    process.env.SESSION_SECRET || "riyaz-dev-session-secret-change-me";
  return new TextEncoder().encode(secret);
}

async function readSession(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (
      typeof payload.userId !== "string" ||
      (payload.role !== "HEAD" && payload.role !== "DISTRIBUTOR")
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      role: payload.role as "HEAD" | "DISTRIBUTOR",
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
    url.pathname =
      session.role === "HEAD" ? "/admin" : "/distributor/catalog";
    return NextResponse.redirect(url);
  }

  if (session && isAdminRoute && session.role !== "HEAD") {
    const url = request.nextUrl.clone();
    url.pathname = "/distributor/catalog";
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
    "/((?!_next/static|_next/image|favicon.ico|uploads/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
