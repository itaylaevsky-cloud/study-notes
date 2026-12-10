// The cheat sheet as a .tex file in Itay's style. GET ?bw=1 for grayscale, ?v=N for an older version,
// ?inline=1 to return it as text (for Overleaf) instead of a download.
import { sheet2tex } from "@/lib/latex/sheet2tex";
import { getCourse, getSheetVersion, latestSheet } from "@/lib/server/study";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = new URL(request.url);
  try {
    const course = await getCourse(slug);
    if (!course) return new Response("קורס לא נמצא", { status: 404 });
    const v = Number(url.searchParams.get("v"));
    const sheet = Number.isInteger(v) && v > 0 ? await getSheetVersion(course.id, v) : await latestSheet(course.id);
    if (!sheet) return new Response("אין דף סיכום", { status: 404 });
    const bw = url.searchParams.get("bw") === "1";
    const tex = sheet2tex(sheet.content, { courseName: course.name_en ? `${course.name_he} (${course.name_en})` : course.name_he, bw });
    const name = `${course.slug}-summary-v${sheet.version}${bw ? "-bw" : ""}.tex`;
    return new Response(tex, {
      headers: {
        "Content-Type": "application/x-tex; charset=utf-8",
        "Cache-Control": "no-store",
        ...(url.searchParams.get("inline") ? {} : { "Content-Disposition": `attachment; filename="${name}"` }),
      },
    });
  } catch (e) {
    console.error(e);
    return new Response("שגיאה בשרת", { status: 500 });
  }
}
