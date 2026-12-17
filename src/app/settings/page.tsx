import Link from "next/link";
import { Copyright, TopBar, btn, card, formatDate } from "@/components/ui";
import { CopyButton } from "@/components/CopyButton";
import { ReminderToggle } from "@/components/ReminderToggle";
import { SetupNeeded } from "@/components/SetupNeeded";
import { DisplaySettings } from "@/components/DisplaySettings";
import { getRules } from "@/lib/server/study";
import { studentCourse } from "@/lib/mode";
import { ResetProgress } from "@/components/StudentProgress";
import { StreakReminderToggle } from "@/components/StreakAlarm";
import { cookies } from "next/headers";
import { USER_COOKIE, sessionFrom } from "@/lib/googleAuth";
import { authEnabled } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const student = studentCourse();
  if (student) {
    // Student mode: only the signed-in account, the display settings and this phone's progress.
    const session = await sessionFrom((await cookies()).get(USER_COOKIE)?.value);
    return (
      <main>
        <TopBar back={`/c/${student}`} title="הגדרות" />
        <Link href="/guide" className={`${card} lift mb-4 flex items-center gap-3 p-4 active:bg-accent-soft`}>
          <span className="text-2xl" aria-hidden>📖</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold text-accent">מדריך לאפליקציה</span>
            <span className="block text-[13.5px] text-muted">שלבים, כוכבים, סטריק, התראות והערות בסיכום</span>
          </span>
          <span className="text-muted">‹</span>
        </Link>
        {(session || authEnabled()) && (
          <section className={`${card} mb-4 p-4`}>
            <div className="text-lg font-bold text-accent">החשבון</div>
            <p className="mt-1 mb-3 text-[15px]">
              {session ? (
                <>
                  {session.name && <>{session.name} · </>}
                  <span dir="ltr">{session.email}</span>
                </>
              ) : (
                "מחוברים בכניסת מתרגל (סיסמה)"
              )}
            </p>
            <form action="/api/auth/logout" method="post">
              <button type="submit" className={btn.ghost}>התנתקות</button>
            </form>
          </section>
        )}
        <section className={`${card} p-4`}>
          <div className="mb-3 text-lg font-bold text-accent">תצוגה</div>
          <DisplaySettings sounds />
        </section>
        <section className={`${card} mt-4 p-4`}>
          <div className="text-lg font-bold text-accent">תזכורת סטריק</div>
          <p className="mt-1 mb-3 text-[15px]">התראה בערב (בסביבות 19:00) רק אם עוד לא תרגלתם היום והסטריק עומד להישבר. השרת יודע רק את יום התרגול האחרון ואת אורך הסטריק, לא תשובות או ציונים.</p>
          <StreakReminderToggle slug={student} />
        </section>
        <section className={`${card} mt-4 p-4`}>
          <div className="text-lg font-bold text-accent">ההתקדמות שלי</div>
          <p className="mt-1 mb-3 text-[15px]">תוצאות המבחנים והנושאים החלשים נשמרים רק בטלפון הזה, ואף אחד אחר לא רואה אותם.</p>
          <ResetProgress slug={student} />
        </section>
      <Copyright full />
      </main>
    );
  }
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
        <div className="mb-3 text-lg font-bold text-accent">תצוגה</div>
        <DisplaySettings />
      </section>

      <section className={`${card} mt-4 p-4`}>
        <div className="text-lg font-bold text-accent">כללי הסיכום (STUDY_RULES.md)</div>
        <p className="mt-1 text-[14px] text-muted">
          {rules ? `גרסה ${rules.version} · עודכנו ${formatDate(rules.updated_at)}` : "אין כללים במסד הנתונים"}
        </p>
        <p className="mt-2 text-[15px]">Claude קורא אותם לבד. ל-Gemini: להדביק אותם בהוראות של ה-Gem בשם Study Notes, ולהעתיק שוב כשהגרסה משתנה.</p>
        <CopyButton label="העתק כללים" url="/api/rules" className={`${btn.soft} mt-3 w-full`} />
      </section>

      <section className={`${card} mt-4 p-4`}>
        <div className="text-lg font-bold text-accent">תזכורת ערב</div>
        <p className="mt-1 mb-3 text-[15px]">כל ערב בסביבות 19:00-20:00, אם עוד לא עשית מבחן באותו יום, תגיע התראה למבחן חזרה קצר. כשמפעילים, נשלחת התראת ניסיון.</p>
        <ReminderToggle />
      </section>

      <section className={`${card} mt-4 p-4`}>
        <div className="text-lg font-bold text-accent">גיבוי שבועי</div>
        <p className="mt-1 text-[15px]">
          {process.env.BACKUP_TOKEN ? "מוגדר. כל יום שישי נשמר עותק בתיקייה Study Notes backup ב-Google Drive." : "עוד לא מוגדר. ההוראות בקובץ backup/README.md בריפו."}
        </p>
      </section>
    </main>
  );
}
