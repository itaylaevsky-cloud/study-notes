// Every page and API route needs the app password cookie, except the paths in isPublicPath.
// With no APP_PASSWORD set the app stays open (so a fresh deploy works before the password is added).
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, authEnabled, authToken, isPublicPath, sameToken } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  if (!authEnabled() || isPublicPath(request.nextUrl.pathname)) return NextResponse.next();
  const expected = await authToken(process.env.APP_PASSWORD!);
  if (sameToken(request.cookies.get(AUTH_COOKIE)?.value, expected)) return NextResponse.next();

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "צריך להתחבר" }, { status: 401 });
  }
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  // Skip static build files; everything else goes through the check above.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
