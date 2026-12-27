// Every page and API route needs the app password cookie or a Google session (student app), except
// the paths in isPublicPath. With neither set up the app stays open (so a fresh deploy works before the password is added).
// In student mode (STUDENT_COURSE set) owner tools are gone and every page points at the one course.
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, authEnabled, authToken, isPublicPath, passwordEnabled, sameToken } from "@/lib/auth";
import { GUEST_COOKIE, guestMayUse, readGuestCookie } from "@/lib/guest";
import { USER_COOKIE, sessionFrom } from "@/lib/googleAuth";
import { blockedForStudents, otherCourse, previewCourse, studentCourse } from "@/lib/mode";

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const student = studentCourse();
  if (student && (blockedForStudents(path) || path === "/" || otherCourse(path, student, previewCourse()))) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "לא זמין" }, { status: 404 });
    return NextResponse.redirect(new URL(`/c/${student}`, request.url));
  }

  if (!authEnabled() || isPublicPath(path)) return NextResponse.next();
  if (passwordEnabled()) {
    const expected = await authToken(process.env.APP_PASSWORD!);
    if (sameToken(request.cookies.get(AUTH_COOKIE)?.value, expected)) return NextResponse.next();
    // A guest of the owner's app: a short list of paths, and the pages check the courses themselves.
    if (!student && (await readGuestCookie(request.cookies.get(GUEST_COOKIE)?.value, process.env.APP_PASSWORD!))) {
      if (guestMayUse(request.method, path)) return NextResponse.next();
      if (path.startsWith("/api/")) return NextResponse.json({ error: "לא זמין לאורחים" }, { status: 403 });
      return NextResponse.redirect(new URL("/", request.url));
    }
  }
  if (await sessionFrom(request.cookies.get(USER_COOKIE)?.value)) return NextResponse.next();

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
