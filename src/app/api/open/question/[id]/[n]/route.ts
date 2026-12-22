// A photo of the weekly open question itself: for everyone in the course (staff only in the staging course).
import { questionPhoto } from "@/lib/server/openQuestions";
import { viewer } from "@/lib/server/staff";
import { studentCourse } from "@/lib/mode";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; n: string }> }) {
  const student = studentCourse();
  if (!student) return new Response("not found", { status: 404 });
  const { id, n } = await params;
  if (!/^\d{1,12}$/.test(id) || !/^[0-2]$/.test(n)) return new Response("not found", { status: 404 });
  try {
    const photo = await questionPhoto(Number(id), Number(n));
    if (!photo || !(photo.course === student || (await viewer())?.staff)) return new Response("not found", { status: 404 });
    return new Response(new Uint8Array(photo.bytes), {
      headers: { "Content-Type": photo.mime, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" },
    });
  } catch (e) {
    console.error(e);
    return new Response("server error", { status: 500 });
  }
}
