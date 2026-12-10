import Link from "next/link";
import { TopBar, btn, card, formatDate } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { listCourses, type CourseCard } from "@/lib/server/study";
import { kindLabel } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Home() {
  let courses: CourseCard[] = [];
  let error: unknown = null;
  try {
    courses = await listCourses();
  } catch (e) {
    error = e;
  }
  return (
    <main>
      <TopBar title="סיכומים">
        <Link href="/settings" aria-label="הגדרות" className="flex h-11 w-11 items-center justify-center rounded-full text-xl active:bg-accent-soft">
          ⚙
        </Link>
      </TopBar>
      {error ? (
        <SetupNeeded error={error} />
      ) : courses.length === 0 ? (
        <p className="py-10 text-center text-muted">עדיין אין קורסים. העלה סיכום הרצאה ל-Claude או ל-Gemini כדי להתחיל.</p>
      ) : (
        <ul className="mt-2 space-y-3">
          {courses.map((c) => (
            <li key={c.id}>
              <Link href={`/c/${c.slug}`} className={`${card} block p-4 active:bg-accent-soft`}>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-bold text-accent">{c.name_he}</span>
                  {c.name_en && <span className="truncate text-sm text-muted">{c.name_en}</span>}
                </div>
                <div className="mt-1 text-[14px] text-muted">
                  {c.sessions} מפגשים · {c.questions} שאלות
                </div>
                {c.last && (
                  <div className="mt-2 text-[14px]">
                    אחרון: {kindLabel(c.last.kind)} {c.last.number}, {c.last.title}
                    {c.last.session_date ? ` (${formatDate(c.last.session_date)})` : ""}
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6">
        <Link href="/import" className={`${btn.ghost} w-full`}>
          ייבוא סיכום מ-Gemini
        </Link>
      </div>
    </main>
  );
}
