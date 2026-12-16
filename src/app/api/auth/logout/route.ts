// POST -> signs this device out (Google session and app password cookie), then back to the login page.
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE } from "@/lib/auth";
import { USER_COOKIE } from "@/lib/googleAuth";

export async function POST(request: NextRequest) {
  const res = NextResponse.redirect(new URL("/login", request.url), 303);
  res.cookies.delete(USER_COOKIE);
  res.cookies.delete(AUTH_COOKIE);
  return res;
}
