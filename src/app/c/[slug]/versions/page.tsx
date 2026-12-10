import Link from "next/link";
import { notFound } from "next/navigation";
import { TopBar, btn, card, formatDate } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { RestoreButton } from "@/components/RestoreButton";
import { getCourse, listSheetVersions } from "@/lib/server/study";

export const dynamic = "force-dynamic";

function who(madeBy: string): string {
  if (madeBy === "yarden") return "עריכה שלך";
  if (madeBy === "gemini") return "Gemini";
  if (madeBy === "claude") return "Claude";
  const m = madeBy.match(/^restore-(\d+)$/);
  return m ? `שחזור של גרסה ${m[1]}` : madeBy;
}

export default async function VersionsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let data;
  try {
    const course = await getCourse(slug);
    if (!course) notFound();
    data = { course, versions: await listSheetVersions(course.id) };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back={`/c/${slug}/sheet`} title="גרסאות" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { course, versions } = data;
  const [current, ...older] = versions;
  return (
    <main>
      <TopBar back={`/c/${course.slug}/sheet`} title="גרסאות של דף הסיכום" />
      <p className="text-[14px] text-muted">כל שינוי (מפגש חדש, עריכה שלך, שחזור) נשמר כגרסה חדשה. שחזור לא מוחק כלום: הגרסה הישנה פשוט נשמרת שוב מעל הנוכחית.</p>
      <ul className="mt-4 space-y-3">
        {current && (
          <li className={`${card} p-4`} style={{ boxShadow: "inset 0 0 0 2px var(--accent)" }}>
            <div className="font-bold text-accent">גרסה {current.version} · הנוכחית</div>
            <div className="mt-1 text-[14px] text-muted">
              {who(current.made_by)} · {formatDate(current.created_at)} · {current.sections} פרקים · {current.boxes} קופסאות
            </div>
          </li>
        )}
        {older.map((v) => (
          <li key={v.version} className={`${card} p-4`}>
            <div className="font-bold">גרסה {v.version}</div>
            <div className="mt-1 text-[14px] text-muted">
              {who(v.made_by)} · {formatDate(v.created_at)} · {v.sections} פרקים · {v.boxes} קופסאות
            </div>
            <div className="mt-3 flex gap-2">
              <Link href={`/c/${course.slug}/sheet?v=${v.version}`} className={btn.ghost}>
                הצג
              </Link>
              <RestoreButton slug={course.slug} version={v.version} />
            </div>
          </li>
        ))}
      </ul>
      {older.length === 0 && <p className="mt-4 text-center text-muted">אין עדיין גרסאות קודמות</p>}
    </main>
  );
}
