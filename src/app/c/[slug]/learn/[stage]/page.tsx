import { notFound } from "next/navigation";
import { MdInline } from "@/components/Md";
import { TopBar } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { DailyPractice, JumpTest, Lesson } from "@/components/Lesson";
import { conceptTitles, getRoadmap, latestSheet, reviewPool } from "@/lib/server/study";
import { isPreview, openCourse } from "@/lib/server/courseAccess";
import { BoostPill } from "@/components/PrizeChest";
import { shopEnabled } from "@/lib/mode";
import { findStage, stageCards } from "@/lib/roadmap";

export const dynamic = "force-dynamic";

/** /c/[slug]/learn/<stage key> = one stage of the learning path; /learn/daily = the daily practice. */
export default async function LearnPage({ params }: { params: Promise<{ slug: string; stage: string }> }) {
  const { slug, stage: key } = await params;
  let data;
  try {
    const course = await openCourse(slug);
    if (!course) notFound();
    const [concepts, sheet, pool] = await Promise.all([conceptTitles(course.id), latestSheet(course.id), reviewPool(course.id)]);
    const roadmap = await getRoadmap(course.id, new Set(Object.keys(concepts)));
    if (!roadmap) notFound();
    data = { course, concepts, sheet, pool: pool.questions, roadmap };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back={`/c/${slug}`} title="שלב" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  const { course, concepts, sheet, pool, roadmap } = data;
  if (key === "daily")
    return (
      <main>
        <TopBar back={`/c/${course.slug}`} title="תרגול יומי" />
        <BoostPill slug={course.slug} />
        <DailyPractice slug={course.slug} roadmap={roadmap} pool={pool} concepts={concepts} />
      </main>
    );
  const jump = /^jump-(\d+)$/.exec(key);
  if (jump) {
    const unit = Number(jump[1]);
    if (!roadmap.units[unit] || unit === 0) notFound();
    return (
      <main>
        <TopBar back={`/c/${course.slug}`} title={`קפיצה ליחידה ${unit + 1}`} />
        <BoostPill slug={course.slug} />
        <JumpTest slug={course.slug} roadmap={roadmap} unit={unit} pool={pool} concepts={concepts} />
      </main>
    );
  }
  const found = findStage(roadmap, key);
  if (!found) notFound();
  const { unit, stage } = found;
  const cards = sheet ? stageCards(sheet.content, stage.concepts) : [];
  const want = new Set(stage.concepts);
  return (
    <main>
      <TopBar back={`/c/${course.slug}`} title={<MdInline>{stage.title}</MdInline>} />
      <BoostPill slug={course.slug} />
      <Lesson slug={course.slug} roadmap={roadmap} stage={stage} unitTitle={unit.title} cards={cards} pool={pool.filter((q) => q.concept_key && want.has(q.concept_key))} concepts={concepts} preview={isPreview(course.slug)} chests={shopEnabled(course.slug)} />
    </main>
  );
}
