// One drawing from study.figures. Ids never change and a figure is never rewritten (a new drawing gets
// a new id), so the phone may cache it for good. SVGs get a CSP that blocks any script inside them.
import { getFigure } from "@/lib/server/study";
import { mayOpen } from "@/lib/server/guests";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new Response("not found", { status: 404 });
  try {
    const fig = await getFigure(id);
    if (!fig || !(await mayOpen(fig.course))) return new Response("not found", { status: 404 });
    return new Response(new Uint8Array(fig.bytes), {
      headers: {
        "Content-Type": fig.mime,
        "Cache-Control": "private, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
      },
    });
  } catch (e) {
    console.error(e);
    return new Response("server error", { status: 500 });
  }
}
