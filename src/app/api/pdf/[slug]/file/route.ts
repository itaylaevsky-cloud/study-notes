// The built files, behind the app password: ?page=N for one page image, ?download=1 for the PDF,
// ?bw=1 for the grayscale print version of either.
// Redirects to a signed Storage link that expires in two minutes, so nothing is ever public.
import { getPdfStatus, pdfPath, signedPdfUrl } from "@/lib/server/study";
import { openCourse } from "@/lib/server/courseAccess";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = new URL(request.url);
  try {
    const course = await openCourse(slug);
    if (!course) return new Response("not found", { status: 404 });
    const st = await getPdfStatus(course.id);
    if (!st || st.status !== "done" || !st.pages) return new Response("no pdf yet", { status: 404 });

    // ?bw=1: the grayscale print version (built next to the colour one since pages_bw exists).
    const bw = url.searchParams.get("bw") === "1" && !!st.pages_bw;
    const pre = bw ? "bw-" : "";
    const pages = bw ? st.pages_bw! : st.pages;
    let target: string;
    if (url.searchParams.get("download")) {
      target = await signedPdfUrl(pdfPath(course.id, st.sheet_version, `${pre}doc.pdf`), `${course.slug}-summary-v${st.sheet_version}${bw ? "-bw" : ""}.pdf`);
    } else {
      const page = Number(url.searchParams.get("page"));
      if (!Number.isInteger(page) || page < 1 || page > pages) return new Response("bad page", { status: 400 });
      target = await signedPdfUrl(pdfPath(course.id, st.sheet_version, `${pre}page-${page}.jpg`));
    }
    return new Response(null, { status: 302, headers: { Location: target, "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return new Response("server error", { status: 500 });
  }
}
