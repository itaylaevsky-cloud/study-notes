import Link from "next/link";
import { Copyright, TopBar, btn, card, formatDate } from "@/components/ui";
import { CopyButton } from "@/components/CopyButton";
import { ReminderToggle } from "@/components/ReminderToggle";
import { SetupNeeded } from "@/components/SetupNeeded";
import { DisplaySettings } from "@/components/DisplaySettings";
import { currentGuest } from "@/lib/server/guests";
import { getCourse, getRules } from "@/lib/server/study";
import { previewCourse, shopEnabled, studentCourse } from "@/lib/mode";
import { CloudStatus, ResetProgress } from "@/components/StudentProgress";
import { StreakReminderToggle } from "@/components/StreakAlarm";
import { FeedbackForm } from "@/components/FeedbackForm";
import { CalmModeToggle, HideWhenCalm } from "@/components/CalmMode";
import { roleLabel } from "@/lib/staff";
import { unreadFeedback, viewer } from "@/lib/server/staff";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const student = studentCourse();
  if (student) {
    // Student mode: the guide, the signed-in account (staff get their screen), display settings,
    // the streak reminder, feedback to the staff, and this phone's progress.
    const me = await viewer().catch(() => null);
    const unread = me?.staff ? await unreadFeedback().catch(() => 0) : 0;
    // The preview link only while a staging course exists (after a release there is none).
    const preview = me?.staff && previewCourse() ? await getCourse(previewCourse()!).catch(() => null) : null;
    return (
      <main>
        <TopBar title="הגדרות" />
        <Link href="/guide" className={`${card} lift mb-4 flex items-center gap-3 p-4 active:bg-accent-soft`}>
          <span className="text-2xl" aria-hidden>📖</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold text-accent">מדריך לאפליקציה</span>
            <span className="block text-[13.5px] text-muted">{shopEnabled(student) ? "שלבים, סטריק, תיבות פרס, חנות, ליגות והתראות" : "שלבים, כוכבים, סטריק, התראות והערות בסיכום"}</span>
          </span>
          <span className="text-muted">‹</span>
        </Link>
        {me?.staff && (
          <Link href="/staff" className={`${card} lift mb-4 flex items-center gap-3 p-4 active:bg-accent-soft`}>
            <span className="text-2xl" aria-hidden>🧑‍🏫</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-bold text-accent">מסך {me.role === "lecturer" ? "מרצה" : "מתרגל"}</span>
              <span className="block text-[13.5px] text-muted">סטטיסטיקה, ביקורות ורשימת הקורס{unread ? ` · ${unread} ביקורות חדשות` : ""}</span>
            </span>
            <span className="text-muted">‹</span>
          </Link>
        )}
        {me?.staff && [student, previewCourse()].some((c) => c && shopEnabled(c)) && (
          <Link href="/staff?tab=open" className={`${card} lift mb-4 flex items-center gap-3 p-4 active:bg-accent-soft`}>
            <span className="text-2xl" aria-hidden>📝</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-bold text-accent">שאלה פתוחה של השבוע</span>
              <span className="block text-[13.5px] text-muted">פרסום שאלה חדשה ובדיקת התשובות</span>
            </span>
            <span className="text-muted">‹</span>
          </Link>
        )}
        {preview && (
          <Link href={`/c/${preview.slug}`} className={`${card} lift mb-4 flex items-center gap-3 p-4 active:bg-accent-soft`}>
            <span className="text-2xl" aria-hidden>🧪</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-bold text-accent">תצוגה מקדימה: הקורס המעודכן</span>
              <span className="block text-[13.5px] text-muted">כל היחידות בסדר הסופי, לפני שהן עולות לסטודנטים. רק הצוות רואה.</span>
            </span>
            <span className="text-muted">‹</span>
          </Link>
        )}
        {me && (
          <section className={`${card} mb-4 p-4`}>
            <div className="flex items-center gap-2 text-lg font-bold text-accent">
              החשבון
              {me.staff && <span className="rounded-full bg-accent px-2.5 py-0.5 text-[12.5px] font-semibold text-[var(--on-accent)]">{roleLabel(me.role) || "מתרגל"}</span>}
            </div>
            <p className="mt-1 mb-3 text-[15px]">
              {me.email ? (
                <>
                  {me.name && <>{me.name} · </>}
                  <span dir="ltr">{me.email}</span>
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
          <div className="text-lg font-bold text-accent">🌿 למידה רגועה</div>
          <p className="mt-1 mb-3 text-[15px]">
            למי שמעדיף ללמוד בלי לחץ: בלי סטריק, בלי שעון מעורר ותזכורות, ומחוץ לתחרות. המפה, השלבים והסיכום נשארים, ומתקדמים מתי שרוצים. אפשר לחזור בכל רגע בלי לאבד כלום.
          </p>
          <CalmModeToggle />
        </section>
        <HideWhenCalm>
          <section className={`${card} mt-4 p-4`}>
          <div className="text-lg font-bold text-accent">תזכורת סטריק</div>
          <p className="mt-1 mb-3 text-[15px]">התראה בערב (בסביבות 19:00) רק אם עוד לא תרגלתם היום והסטריק עומד להישבר. בשביל התזכורת השרת צריך רק את יום התרגול האחרון ואת אורך הסטריק.</p>
          <StreakReminderToggle slug={student} />
        </section>
        </HideWhenCalm>
        <section className={`${card} mt-4 p-4`}>
          <div className="text-lg font-bold text-accent">ההתקדמות שלי</div>
          <p className="mt-1 mb-3 text-[15px]">
            {me?.email
              ? "ההתקדמות שמורה בחשבון שלכם, אז היא מחכה לכם בכל טלפון או מחשב שתיכנסו ממנו, גם אם תחליפו טלפון. המתרגל רואה רק סיכום: באיזה שלב אתם, כוכבים, XP, סטריק וימי תרגול. התשובות עצמן לא נשלחות לאף אחד."
              : "ההתקדמות נשמרת בטלפון הזה. המתרגל רואה רק סיכום: באיזה שלב אתם, כוכבים, XP, סטריק וימי תרגול. התשובות עצמן לא נשלחות לאף אחד."}
          </p>
          {me?.email && <CloudStatus slug={student} />}
          <ResetProgress slug={student} />
        </section>
        {me?.email && (
          <section className={`${card} mt-4 p-4`}>
            <div className="text-lg font-bold text-accent">ביקורת ורעיונות</div>
            <p className="mt-1 mb-3 text-[15px]">משהו לא עובד, חסר או מבלבל? רעיון לשיפור? ההודעה נשלחת ישירות למתרגל, ורק הוא רואה אותה.</p>
            <FeedbackForm />
          </section>
        )}
        <p className="mt-6 text-center text-[13px]">
          <Link href="/privacy" className="text-muted underline">מדיניות פרטיות</Link>
        </p>
        <Copyright full />
      </main>
    );
  }
  const guest = await currentGuest();
  if (guest) {
    return (
      <main>
        <TopBar back="/" title="הגדרות" />
        <section className={`${card} p-4`}>
          <div className="mb-3 text-lg font-bold text-accent">תצוגה</div>
          <DisplaySettings />
        </section>
        <section className={`${card} mt-4 p-4`}>
          <div className="text-lg font-bold text-accent">{guest.name}</div>
          <p className="mt-1 mb-3 text-[15px]">כניסת אורח. תוצאות המבחנים נשמרות בנפרד לכל אורח. איתי רואה רק מתי נכנסת לאחרונה וכמה מבחנים עשית.</p>
          <form action="/api/auth/logout" method="post">
            <button type="submit" className={btn.ghost}>התנתקות</button>
          </form>
        </section>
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

      <Link href="/guests" className={`${card} lift mt-4 flex items-center gap-3 p-4 active:bg-accent-soft`}>
        <span className="text-2xl" aria-hidden>👥</span>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold text-accent">אורחים</span>
          <span className="block text-[14px] text-muted">מי עוד יכול להיכנס, ואילו קורסים כל אחד רואה</span>
        </span>
        <span className="text-muted">‹</span>
      </Link>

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
