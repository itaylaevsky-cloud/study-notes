// Plain-text context for an AI chat: the current cheat sheet, existing concept keys and weak topics.
import { aiContext } from "@/lib/server/study";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const text = await aiContext(slug);
    if (!text) return new Response("קורס לא נמצא", { status: 404 });
    return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return new Response("שגיאה בשרת", { status: 500 });
  }
}
