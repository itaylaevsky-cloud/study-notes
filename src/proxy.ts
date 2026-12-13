// Every page and API route needs the app password cookie, except the paths in isPublicPath.
// With no APP_PASSWORD set the app stays open (so a fresh deploy works before the password is added).
// In student mode (STUDENT_COURSE set) owner tools are gone and every page points at the one course.
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, authEnabled, authToken, isPublicPath, sameToken } from "@/lib/auth";
import { blockedForStudents, otherCourse, studentCourse } from "@/lib/mode";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const student = studentCourse();
  if (student && (blockedForStudents(path) || path === "/" || otherCourse(path, student))) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "לא זמין" }, { status: 404 });
    return NextResponse.redirect(new URL(`/c/${student}`, request.url));
  }

  if (!authEnabled() || isPublicPath(path)) return NextResponse.next();
  const expected = await authToken(process.env.APP_PASSWORD!);
  if (sameToken(request.cookies.get(AUTH_COOKIE)?.value, expected)) return NextResponse.next();

  if (path.startsWith("/api/")) {
    return NextResponse.json({ error: "צריך להתחבר" }, { status: 401 });
  }
  const login = new URL("/login", request.url);
  login.searchParams.set("next", path + request.nextUrl.search);
  return NextResponse.redirect(login);
}

export const config = {
  // Skip static build files; everything else goes through the check above.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
