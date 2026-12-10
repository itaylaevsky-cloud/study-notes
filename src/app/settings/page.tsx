import { TopBar, btn, card, formatDate } from "@/components/ui";
import { CopyButton } from "@/components/CopyButton";
import { SetupNeeded } from "@/components/SetupNeeded";
import { getRules } from "@/lib/server/study";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  let rules;
  try {
    rules = await getRules();
  } catch (e) {
    return (
      <main>
        <TopBar back="/" title="הגדרות" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  return (
    <main>
      <TopBar back="/" title="הגדרות" />
      <section className={`${card} p-4`}>
        <div className="text-lg font-bold text-accent">כללי הסיכום (STUDY_RULES.md)</div>
        <p className="mt-1 text-[14px] text-muted">
          {rules ? `גרסה ${rules.version} · עודכנו ${formatDate(rules.updated_at)}` : "אין כללים במסד הנתונים"}
        </p>
        <p className="mt-2 text-[15px]">Claude קורא אותם לבד. ל-Gemini: להדביק אותם בהוראות של ה-Gem בשם Study Notes, ולהעתיק שוב כשהגרסה משתנה.</p>
        <CopyButton label="העתק כללים" url="/api/rules" className={`${btn.soft} mt-3 w-full`} />
      </section>
    </main>
  );
}
