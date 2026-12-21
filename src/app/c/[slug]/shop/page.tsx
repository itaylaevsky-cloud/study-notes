// Student app: the shop (streak revival, open every stage) and the weekly open question.
import { notFound } from "next/navigation";
import { TopBar } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { ShopScreen } from "@/components/ShopScreen";
import { openCourse } from "@/lib/server/courseAccess";
import { viewer } from "@/lib/server/staff";
import { activeQuestion, myAnswers } from "@/lib/server/openQuestions";
import { shopEnabled } from "@/lib/mode";

export const dynamic = "force-dynamic";

export default async function ShopPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!shopEnabled(slug)) notFound();
  let data;
  try {
    const course = await openCourse(slug);
    if (!course) notFound();
    const v = await viewer();
    const [question, mine] = await Promise.all([activeQuestion(slug), v?.email ? myAnswers(v.email, slug) : []]);
    data = { question, mine, signedIn: !!v?.email };
  } catch (e) {
    if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
    return (
      <main>
        <TopBar back={`/c/${slug}`} title="החנות" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  return (
    <main>
      <TopBar back={`/c/${slug}`} title="החנות" />
      <ShopScreen slug={slug} {...data} />
    </main>
  );
}
