import Link from "next/link";
import { notFound } from "next/navigation";
import { TopBar, btn, card, formatDate } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { CopyButton } from "@/components/CopyButton";
import { getCourse, latestSheet, listSessions, questionCounts, recentAttempts, weakConcepts } from "@/lib/server/study";
import { kindLabel, type Session } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let data;
  try {
    const course = await getCourse(slug);
    if (!course) notFound();
    const [sessions, sheet, counts, weak, attempts] = await Promise.all([
      listSessions(course.id),
      latestSheet(course.id),
      questionCounts(course.id),
      weakConcepts(course.id),
      recentAttempts(course.id),
    ]);
    data = { course, sessions, sheet, counts, weak, attempts };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back="/" title="קורס" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { course, sessions, sheet, counts, weak, attempts } = data;
  const groups: [string, Session[]][] = [
    ["הרצאות", sessions.filter((s) => s.kind === "lecture")],
    ["תרגולים", sessions.filter((s) => s.kind === "recitation")],
  ];

  return (
    <main>
      <TopBar back="/" title={course.name_he} />
      {(course.name_en || course.lecturer || course.ta) && (
        <p className="text-[14px] text-muted">
          {[course.name_en, course.lecturer && `מרצה: ${course.lecturer}`, course.ta && `מתרגל: ${course.ta}`].filter(Boolean).join(" · ")}
        </p>
      )}

      <Link href={`/c/${course.slug}/sheet`} className={`${card} mt-4 block p-4 active:bg-accent-soft`}>
        <div className="text-lg font-bold text-accent">דף הסיכום</div>
        <div className="mt-1 text-[14px] text-muted">
          {sheet ? `${sheet.content.sections.length} פרקים · גרסה ${sheet.version} · עודכן ${formatDate(sheet.created_at)}` : "עוד אין דף סיכום"}
        </div>
      </Link>

      <div className={`${card} mt-3 p-4`}>
        <div className="text-lg font-bold text-accent">מבחנים</div>
        <div className="mt-1 text-[14px] text-muted">
          {counts.mcq} שאלות אמריקאיות · {counts.open} שאלות פתוחות
          {attempts.length ? ` · אחרונים: ${attempts.map((a) => `${Math.round(Number(a.score) * 100)}%`).join(", ")}` : ""}
        </div>
        {counts.mcq + counts.open > 0 && (
          <Link href={`/c/${course.slug}/test`} className={`${btn.primary} mt-3 w-full`}>
            מבחן חזרה (10 שאלות)
          </Link>
        )}
        {weak.length > 0 && (
          <div className="mt-3">
            <div className="text-[14px] font-semibold" style={{ color: "var(--c-important)" }}>
              נושאים חלשים ({weak.length})
            </div>
            <ul className="mt-1 space-y-1 text-[14px]">
              {weak.slice(0, 6).map((w) => (
                <li key={w.key} className="flex items-center gap-2">
                  <span className="h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-accent-soft">
                    <span className="block h-full" style={{ width: `${Math.round(w.strength * 100)}%`, background: "var(--c-important)" }} />
                  </span>
                  <Link href={`/c/${course.slug}/sheet?q=${encodeURIComponent(w.title)}`} className="truncate underline">
                    {w.title}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[12.5px] text-muted">מבחן החזרה שואל עליהם יותר.</p>
          </div>
        )}
      </div>

      {groups.map(([label, list]) =>
        list.length ? (
          <section key={label} className="mt-6">
            <h2 className="mb-2 text-[15px] font-semibold text-muted">{label}</h2>
            <ul className="space-y-2">
              {list.map((s) => (
                <li key={s.id}>
                  <Link href={`/s/${s.id}`} className={`${card} flex items-center gap-3 p-3 active:bg-accent-soft`}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft font-bold text-accent">{s.number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium" dir="auto">
                        {s.title}
                      </span>
                      <span className="block text-[13px] text-muted">
                        {kindLabel(s.kind)} {s.number}
                        {s.session_date ? ` · ${formatDate(s.session_date)}` : ""} · {s.made_by === "gemini" ? "Gemini" : "Claude"}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null,
      )}

      <section className="mt-8">
        <h2 className="mb-1 text-[15px] font-semibold text-muted">הוספת מפגש עם Gemini</h2>
        <p className="mb-3 text-[14px] text-muted">מעתיק את דף הסיכום הנוכחי ואת הנושאים החלשים, להדבקה ב-Gem לפני הסיכומים החדשים.</p>
        <CopyButton label="העתק הקשר ל-AI" url={`/api/context/${course.slug}`} className={`${btn.soft} w-full`} />
      </section>
    </main>
  );
}
