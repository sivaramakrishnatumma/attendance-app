import { NextResponse, type NextRequest } from "next/server";

// Optimistic checks only: a missing cookie goes straight to sign-in.
// Every page and API call still checks the session against the database.
const EMPLOYEE_COOKIE = "att_session";
const ADMIN_COOKIE = "att_admin";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login") return NextResponse.next();
    if (!request.cookies.has(ADMIN_COOKIE)) {
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
    return NextResponse.next();
  }

  if (pathname === "/login") return NextResponse.next();
  if (!request.cookies.has(EMPLOYEE_COOKIE)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Pages only: skip the API, Next.js internals and static files.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icons|manifest.webmanifest|.*\\..*).*)"],
};
