import Link from "next/link";
import { MdInline } from "@/components/Md";
import { notFound } from "next/navigation";
import { Chip, Ring, TopBar, btn, card, formatDate } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { CopyButton } from "@/components/CopyButton";
import { conceptTitles, courseMastery, getRoadmap, latestSheet, listSessions, questionCounts, recentAttempts, weakConcepts } from "@/lib/server/study";
import { currentGuest } from "@/lib/server/guests";
import { isPreview, openCourse } from "@/lib/server/courseAccess";
import { kindLabel, type Session } from "@/lib/types";
import { scoreTone } from "@/lib/quiz";
import { appName, shopEnabled, studentCourse } from "@/lib/mode";
import { activeQuestion } from "@/lib/server/openQuestions";
import { StudentCourseHeader } from "@/components/StudentProgress";
import { RoadmapView } from "@/components/RoadmapView";

export const dynamic = "force-dynamic";

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const student = !!studentCourse();
  const guest = await currentGuest();
  let data;
  try {
    const course = await openCourse(slug);
    if (!course) notFound();
    // Student mode keeps progress on the phone, so it needs the concept titles instead of the scores.
    const [sessions, sheet, counts, weak, attempts, level, titles] = await Promise.all([
      listSessions(course.id),
      latestSheet(course.id),
      questionCounts(course.id),
      student ? [] : weakConcepts(course.id),
      student ? [] : recentAttempts(course.id),
      student ? null : courseMastery(course.id),
      student ? conceptTitles(course.id) : {},
    ]);
    const roadmap = student ? await getRoadmap(course.id, new Set(Object.keys(titles))) : null;
    // The shop card on the map, with this week's open question (a missing table must not break the map).
    const shop = shopEnabled(course.slug) ? { openQuestion: (await activeQuestion(course.slug).catch(() => null))?.title ?? null } : null;
    data = { course, sessions, sheet, counts, weak, attempts, level, titles, roadmap, shop };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back="/" title="קורס" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { course, sessions, sheet, counts, weak, attempts, level, titles, roadmap, shop } = data;
  const groups: [string, Session[]][] = [
    ["הרצאות", sessions.filter((s) => s.kind === "lecture")],
    ["תרגולים", sessions.filter((s) => s.kind === "recitation")],
  ];

  return (
    <main>
      <TopBar back={student ? undefined : "/"} title={student ? appName() : course.name_he}>
      </TopBar>
      {isPreview(course.slug) && (
        <Link href={`/c/${studentCourse()}`} className="preview-banner rise mb-3 flex items-center gap-2 rounded-2xl px-4 py-2.5 text-[14px] font-semibold">
          <span aria-hidden>🧪</span>
          <span className="min-w-0 flex-1">תצוגה מקדימה לצוות: הקורס המעודכן. סטודנטים לא רואים אותו.</span>
          <span className="underline">לקורס הפעיל</span>
        </Link>
      )}
      {roadmap ? (
        <RoadmapView slug={course.slug} title={student ? appName() : course.name_he} subtitle={student ? `${isPreview(course.slug) ? "תצוגה מקדימה" : "מפת הלמידה"} · ${course.name_he}` : undefined} roadmap={roadmap} preview={isPreview(course.slug)} shop={shop} />
      ) : student ? (
        <StudentCourseHeader title={course.name_he} slug={course.slug} concepts={titles} sessions={sessions.length} questions={counts.mcq + counts.open} />
      ) : (
      <div className={`${card} rise mt-1 flex items-center gap-4 p-4`}>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] text-muted">{[course.name_en, course.lecturer && `מרצה: ${course.lecturer}`, course.ta && `מתרגל: ${course.ta}`].filter(Boolean).join(" · ")}</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Chip>{sessions.length} מפגשים</Chip>
            <Chip color="var(--c-formula)">{counts.mcq + counts.open} שאלות</Chip>
            {level && <Chip color="var(--good)">{`${level.tested}/${level.total} נושאים נבדקו`}</Chip>}
          </div>
          {attempts.length > 0 && (
            <div className="mt-3 flex items-end gap-1" aria-label="מבחנים אחרונים">
              {[...attempts].reverse().map((a, k) => {
                const p = Math.round(Number(a.score) * 100);
                const tone = scoreTone(p);
                return (
                  <span key={k} className="flex flex-col items-center gap-0.5">
                    <span
                      className="w-5 rounded-t"
                      style={{ height: `${Math.max(4, p * 0.32)}px`, background: tone === "good" ? "var(--good)" : tone === "mid" ? "var(--c-concept)" : "var(--c-important)" }}
                    />
                    <span className="text-[10px] text-muted">{p}</span>
                  </span>
                );
              })}
              <span className="ms-1 text-[11px] text-muted">מבחנים אחרונים</span>
            </div>
          )}
        </div>
        {level ? <Ring percent={level.percent} tone={scoreTone(level.percent)} size={84} stroke={8} sub="שליטה" /> : <Ring percent={0} size={84} stroke={8} label="-" sub="לא נבחנת" tone="mid" />}
      </div>
      )}

      {roadmap && <h2 className="mt-6 mb-2 text-[15px] font-semibold text-muted">עוד כלים</h2>}
      <div className={roadmap ? "grid grid-cols-2 gap-3" : "mt-3 grid grid-cols-2 gap-3"}>
        <Link href={`/c/${course.slug}/sheet`} className={`${card} lift rise flex flex-col p-4 active:bg-accent-soft`}>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl text-xl text-white" style={{ background: "var(--c-formula)" }}>
            ☰
          </span>
          <span className="mt-2 text-lg font-bold text-accent">דף הסיכום</span>
          <span className="text-[13px] text-muted">{sheet ? `${sheet.content.sections.length} פרקים · גרסה ${sheet.version}` : "עוד אין"}</span>
          {sheet && <span className="text-[12px] text-muted">עודכן {formatDate(sheet.created_at)}</span>}
        </Link>
        <Link
          href={counts.mcq + counts.open > 0 ? `/c/${course.slug}/test` : `/c/${course.slug}`}
          className="lift rise flex flex-col rounded-2xl p-4 text-white"
          style={{ background: "linear-gradient(135deg, var(--c-intuition), #1f5f43)" }}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 text-xl">✎</span>
          <span className="mt-2 text-lg font-bold">מבחן חזרה</span>
          <span className="text-[13px] opacity-90">10 שאלות מעורבות</span>
          <span className="text-[12px] opacity-80">{counts.mcq} אמריקאיות · {counts.open} פתוחות</span>
        </Link>
      </div>

      {!student && counts.mcq > 0 && (
        <Link href={`/c/${course.slug}/topics`} className={`${card} lift rise mt-3 flex items-center gap-3 p-4 active:bg-accent-soft`}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl text-white" style={{ background: "var(--c-concept)" }} aria-hidden>
            ▦
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold text-accent">שאלות לפי נושא</span>
            <span className="block text-[13px] text-muted">בוחרים נושאים וסוג שאלות, או תערובת מאוזנת מכולם</span>
          </span>
          <span className="text-muted">‹</span>
        </Link>
      )}

      <div className={weak.length ? `${card} mt-3 p-4` : "hidden"}>
        {weak.length > 0 && (
          <div>
            <div className="text-[15px] font-bold" style={{ color: "var(--c-important)" }}>
              נושאים חלשים ({weak.length})
            </div>
            <ul className="mt-1 space-y-1 text-[14px]">
              {weak.slice(0, 6).map((w) => (
                <li key={w.key} className="flex items-center gap-2">
                  <span className="h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-accent-soft">
                    <span className="block h-full" style={{ width: `${Math.round(w.strength * 100)}%`, background: "var(--c-important)" }} />
                  </span>
                  <Link href={`/c/${course.slug}/sheet?q=${encodeURIComponent(w.title)}`} className="truncate underline">
                    <MdInline>{w.title}</MdInline>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[12.5px] text-muted">מבחן החזרה שואל עליהם יותר.</p>
          </div>
        )}
      </div>

      {groups.map(([label, list]) =>
        list.length && !roadmap ? (
          <section key={label} className="mt-6">
            <h2 className="mb-2 text-[15px] font-semibold text-muted">{label}</h2>
            <ul className="space-y-2">
              {list.map((s) => (
                <li key={s.id}>
                  <Link href={`/s/${s.id}`} className={`${card} lift flex items-center gap-3 p-3 active:bg-accent-soft`}>
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-white"
                      style={{ background: s.kind === "lecture" ? "var(--c-formula)" : "var(--c-intuition)" }}
                    >
                      {s.number}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium" dir="auto">
                        {s.title}
                      </span>
                      <span className="block text-[13px] text-muted">
                        {kindLabel(s.kind)} {s.number}
                        {s.session_date ? ` · ${formatDate(s.session_date)}` : ""} · {s.made_by === "gemini" ? "Gemini" : "Claude"}
                      </span>
                    </span>
                    <span className="text-muted">‹</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null,
      )}

      {!student && !guest && (
        <section className="mt-8">
          <h2 className="mb-1 text-[15px] font-semibold text-muted">הוספת מפגש עם Gemini</h2>
          <p className="mb-3 text-[14px] text-muted">מעתיק את דף הסיכום הנוכחי ואת הנושאים החלשים, להדבקה ב-Gem לפני הסיכומים החדשים.</p>
          <CopyButton label="העתק הקשר ל-AI" url={`/api/context/${course.slug}`} className={`${btn.soft} w-full`} />
        </section>
      )}
    </main>
  );
}
