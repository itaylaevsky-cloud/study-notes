import Link from "next/link";
import { Chip, Ring, TopBar, btn, card, formatDate } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { currentGuest } from "@/lib/server/guests";
import { listCourses, reviewDue, type CourseCard } from "@/lib/server/study";
import { scoreTone } from "@/lib/quiz";
import { kindLabel } from "@/lib/types";

export const dynamic = "force-dynamic";

function greeting(): string {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Jerusalem" }).format(new Date()));
  return h < 5 ? "לילה טוב" : h < 12 ? "בוקר טוב" : h < 17 ? "צהריים טובים" : h < 21 ? "ערב טוב" : "לילה טוב";
}

export default async function Home() {
  const guest = await currentGuest();
  let courses: CourseCard[] = [];
  let due = false;
  let error: unknown = null;
  try {
    [courses, due] = await Promise.all([listCourses(), reviewDue(guest)]);
  } catch (e) {
    error = e;
  }
  const target = courses.find((c) => c.questions > 0);
  const today = new Intl.DateTimeFormat("he-IL", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jerusalem" }).format(new Date());

  return (
    <main>
      <TopBar title="סיכומים">
        <Link href="/settings" aria-label="הגדרות" className="flex h-11 w-11 items-center justify-center rounded-full text-xl active:bg-accent-soft">
          ⚙
        </Link>
      </TopBar>

      {!error && (
        <div className="mt-1 mb-4">
          <div className="text-2xl font-bold">{greeting()}, {guest ? guest.name : "איתי"}</div>
          <div className="text-[14px] text-muted">{today}</div>
        </div>
      )}

      {error ? (
        <SetupNeeded error={error} />
      ) : courses.length === 0 ? (
        <p className="py-10 text-center text-muted">{guest ? "עוד לא נפתחו כאן קורסים. אפשר לבקש מאיתי לפתוח." : "עדיין אין קורסים. העלה סיכום הרצאה ל-Claude או ל-Gemini כדי להתחיל."}</p>
      ) : (
        <>
          {due && target && (
            <Link
              href={`/c/${target.slug}/test`}
              className="lift rise mb-4 flex items-center gap-3 rounded-2xl p-4 text-white"
              style={{ background: "linear-gradient(135deg, var(--c-formula), #1f3a5f)" }}
            >
              <span className="text-2xl">✎</span>
              <span className="flex-1">
                <span className="block font-bold">{guest ? "עוד לא היה מבחן היום" : "עוד לא נבחנת היום"}</span>
                <span className="block text-[14px] opacity-90">{`מבחן חזרה ב${target.name_he}: 10 שאלות, בערך 5 דקות`}</span>
              </span>
              <span className="text-xl">←</span>
            </Link>
          )}

          <ul className="space-y-3">
            {courses.map((c, k) => (
              <li key={c.id} className="rise" style={{ animationDelay: `${k * 50}ms` }}>
                <Link href={`/c/${c.slug}`} className={`${card} lift block overflow-hidden active:bg-accent-soft`}>
                  <div className="flex items-center gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <span className="text-xl font-bold text-accent">{c.name_he}</span>
                        {c.name_en && <span className="truncate text-sm text-muted">{c.name_en}</span>}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Chip>{c.sessions} מפגשים</Chip>
                        <Chip color="var(--c-formula)">{c.questions} שאלות</Chip>
                        {c.weak > 0 && <Chip color="var(--c-important)">{c.weak} חלשים</Chip>}
                        {c.lastScore !== null && <Chip color="var(--good)">מבחן אחרון {c.lastScore}%</Chip>}
                      </div>
                    </div>
                    {c.mastery ? (
                      <Ring percent={c.mastery.percent} tone={scoreTone(c.mastery.percent)} size={60} sub="שליטה" />
                    ) : (
                      <Ring percent={0} size={60} label="-" sub="לא נבחנת" tone="mid" />
                    )}
                  </div>
                  {c.last && (
                    <div className="border-t border-line bg-accent-soft/40 px-4 py-2.5 text-[14px]">
                      <span className="text-muted">אחרון: </span>
                      {kindLabel(c.last.kind)} {c.last.number}, <span dir="auto">{c.last.title}</span>
                      {c.last.session_date ? <span className="block text-[12.5px] text-muted">{formatDate(c.last.session_date)}</span> : null}
                    </div>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {!guest && (
        <div className="mt-6">
          <Link href="/import" className={`${btn.ghost} w-full`}>
            ייבוא סיכום מ-Gemini
          </Link>
        </div>
      )}
    </main>
  );
}
