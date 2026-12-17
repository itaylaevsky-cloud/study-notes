// Student app leagues. GET -> this person's league board (staff: ?league=1..3 to look at any).
// POST { nickname } -> join the leagues, or change nickname.
import { studentCourse } from "@/lib/mode";
import { viewer } from "@/lib/server/staff";
import { leagueView, setNickname } from "@/lib/server/leagues";
import { cleanNickname, leaguesOpen, type LeagueId } from "@/lib/leagues";
import { israelDay } from "@/lib/streakReminder";
import { isRudeNickname } from "@/lib/nicknameFilter";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!studentCourse()) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const v = await viewer();
    if (!v?.email) return Response.json({ error: "צריך להתחבר עם חשבון האוניברסיטה" }, { status: 401 });
    const asked = Number(new URL(request.url).searchParams.get("league"));
    const league = v.staff && [1, 2, 3].includes(asked) ? (asked as LeagueId) : undefined;
    return Response.json({ ...(await leagueView(v.email, league)), staff: v.staff });
  } catch (e) {
    console.error("leagues", e);
    return Response.json({ error: "שגיאה בטעינת הליגות" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!studentCourse()) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const v = await viewer();
    if (!v?.email) return Response.json({ error: "צריך להתחבר עם חשבון האוניברסיטה" }, { status: 401 });
    if (!leaguesOpen(israelDay(new Date()))) return Response.json({ error: "הליגות עוד לא נפתחו" }, { status: 403 });
    const nickname = cleanNickname((await request.json())?.nickname);
    if (!nickname) return Response.json({ error: "כינוי של 2 עד 16 תווים: אותיות, מספרים ורווחים" }, { status: 400 });
    if (isRudeNickname(nickname)) return Response.json({ error: "הכינוי הזה לא מתאים לליגה. נסו משהו אחר 🙂" }, { status: 400 });
    const err = await setNickname(v.email, nickname);
    if (err) return Response.json({ error: err }, { status: 409 });
    return Response.json({ ok: true });
  } catch (e) {
    console.error("leagues join", e);
    return Response.json({ error: "השמירה נכשלה. נסו שוב." }, { status: 500 });
  }
}
