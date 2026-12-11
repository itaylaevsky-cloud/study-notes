// POST a drawing straight into study.figures, for Claude to use while building a session package:
//   curl -X POST "$APP/api/fig/upload?course=<slug>&source=<file, page>" \
//        -H "Authorization: Bearer <token>" -H "Content-Type: image/png" --data-binary @fig.png
// Answers {"id": "<uuid>"}. The token can only add figures; its SHA-256 is in study.settings
// (key figure_upload_token). Outside the app password (see isPublicPath), like cron and backup.
import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";
import { sameToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MIME = new Set(["image/png", "image/jpeg", "image/svg+xml"]);
const MAX = 800_000;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function sha256Hex(s: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function POST(request: Request) {
  try {
    const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
    const { data: row } = await db().from("settings").select("value").eq("key", "figure_upload_token").maybeSingle();
    const expected = (row?.value as { sha256?: string } | null)?.sha256;
    if (!given || !expected || !sameToken(await sha256Hex(given), expected)) {
      await new Promise((r) => setTimeout(r, 500));
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const url = new URL(request.url);
    const course = url.searchParams.get("course") ?? "";
    const source = (url.searchParams.get("source") ?? "").slice(0, 300) || null;
    const mime = (request.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!SLUG.test(course)) return NextResponse.json({ error: "course must be a kebab-case slug" }, { status: 400 });
    if (!MIME.has(mime)) return NextResponse.json({ error: "Content-Type must be image/png, image/jpeg or image/svg+xml" }, { status: 415 });

    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX) return NextResponse.json({ error: `size must be 1..${MAX} bytes` }, { status: 413 });
    if (mime === "image/svg+xml") {
      const text = new TextDecoder().decode(bytes);
      if (/<script|on\w+\s*=|href\s*=\s*["']?\s*(https?:|javascript:)/i.test(text)) {
        return NextResponse.json({ error: "SVG may not contain scripts, event handlers or external links" }, { status: 400 });
      }
    }

    const hex = "\\x" + Buffer.from(bytes).toString("hex");
    const { data, error } = await db().from("figures").insert({ course_slug: course, mime, data: hex, source }).select("id").single();
    if (error) throw new Error(error.message);
    return NextResponse.json({ id: data.id, bytes: bytes.length });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: (e as Error).message || "server error" }, { status: 500 });
  }
}

