// Privacy policy of the student app. Open without signing in (Google asks for its address before the
// sign-in can be published). Plain Hebrew, with a short English summary at the end.
import Link from "next/link";
import type { ReactNode } from "react";
import { Copyright, card } from "@/components/ui";
import { appName } from "@/lib/mode";

const CONTACT = "itaylaevsky@mail.tau.ac.il";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={`${card} mt-3 p-4`}>
      <h2 className="text-[17px] font-bold text-accent">{title}</h2>
      <div className="mt-1.5 space-y-1.5 text-[15px] leading-relaxed">{children}</div>
    </section>
  );
}

export const metadata = { title: "מדיניות פרטיות" };

export default function PrivacyPage() {
  return (
    <main>
      <h1 className="mt-4 text-2xl font-bold text-accent">מדיניות פרטיות</h1>
      <p className="mt-1 text-[14px] text-muted">{appName()} · עודכן ב-23 בדצמבר 2026</p>

      <Part title="מי אנחנו">
        <p>
          האפליקציה היא כלי תרגול לסטודנטים בקורס, שנבנה ומופעל על ידי המתרגל איתי לאבסקי. היא לא שירות רשמי של אוניברסיטת תל אביב. לשאלות ולבקשות:{" "}
          <a href={`mailto:${CONTACT}`} dir="ltr" className="text-accent underline">{CONTACT}</a>.
        </p>
      </Part>

      <Part title="כניסה לאפליקציה">
        <p>
          הכניסה נעשית עם חשבון האוניברסיטה דרך Google. מ-Google מתקבלים רק <b>כתובת המייל והשם</b>, כדי לוודא שאתם רשומים לקורס. אין גישה למיילים, לקבצים או לכל מידע אחר בחשבון.
        </p>
        <p>
          אפשר גם להיכנס עם קוד חד פעמי שנשלח למייל של האוניברסיטה. הקוד נשלח מחשבון ה-Gmail של המתרגל ותקף ל-10 דקות. בשרת נשמרים גיבוב מוצפן של הקוד (לא הקוד עצמו) ומועד השליחה.
        </p>
      </Part>

      <Part title="מה נשמר בשרת">
        <ul className="list-disc space-y-1 ps-5">
          <li>המייל והשם, ומתי נכנסתם (מועד כניסה ראשון ואחרון ומספר הכניסות), ומתי האפליקציה הייתה פתוחה לאחרונה.</li>
          <li>סיכום התקדמות מכל מכשיר: אילו שלבים עברתם וכמה כוכבים, נקודות XP, הימים שבהם תרגלתם, ואם הפעלתם למידה רגועה. <b>התשובות עצמן לא נשמרות בשרת.</b></li>
          <li>עותק של ההתקדמות בחשבון שלכם, כדי שתמשיכו מאותו מקום בכל טלפון: גם חוזק כל נושא (הנושאים החלשים) והציון של כל בוחן. רק המערכת משתמשת בו, והמתרגל לא רואה אותו.</li>
          <li>ביקורות ששלחתם בעצמכם מתוך ההגדרות.</li>
          <li>אם הצטרפתם לליגות: הכינוי שבחרתם, הליגה וה-XP שלכם בליגה (המצטבר והשבועי). <b>אלה גלויים לסטודנטים אחרים בליגה שלכם</b>, אבל רק עם הכינוי, בלי שם או מייל.</li>
          <li>אם הפעלתם תזכורת ערב: כתובת ההתראות של הטלפון (מקושרת לחשבון, כדי שהצוות יוכל לשלוח לכם הודעה), יום התרגול האחרון ואורך הסטריק.</li>
          <li>הודעות שהצוות שלח לכם, ואילו מהן קראתם.</li>
        </ul>
      </Part>

      <Part title="מה נשאר רק בטלפון">
        <p>התשובות שבחרתם בכל שאלה, וההערות וההדגשות שלכם בסיכום, נשמרים רק בטלפון ולא נשלחים לאף אחד.</p>
      </Part>

      <Part title="מי רואה את המידע ולמה">
        <p>
          רק המתרגל, כדי לראות מי משתמש באפליקציה, איפה הקורס עומד ומה כדאי לשפר. המידע לא נמכר, לא משמש לפרסום ולא מועבר לאחרים. הוא לא משפיע על הציון בקורס.
        </p>
        <p className="text-[14px] text-muted">
          המידע נשמר אצל ספקי תשתית: Supabase (מסד הנתונים, באירופה) ו-Vercel (שרת האפליקציה).
        </p>
      </Part>

      <Part title="מחיקה">
        <p>
          אפשר לבקש בכל זמן למחוק את כל המידע שלכם מהשרת, במייל ל-<a href={`mailto:${CONTACT}`} dir="ltr" className="text-accent underline">{CONTACT}</a>. את ההתקדמות אפשר למחוק בעצמכם: בהגדרות, “איפוס ההתקדמות”, והיא נמחקת גם מהטלפון וגם מהעותק בחשבון. המידע בשרת נמחק בסוף הסמסטר.
        </p>
      </Part>

      <section className={`${card} mt-3 p-4`} dir="ltr" lang="en">
        <h2 className="text-[16px] font-bold text-accent">In English</h2>
        <p className="mt-1.5 text-[14px] leading-relaxed">
          A practice app for students of one course, run by the teaching assistant Itay Laevsky (not an official Tel Aviv University service). Google sign-in gives us only your
          email and name, used to check you are enrolled. You can also sign in with a one-time code sent to your university email from the Gmail account of the teaching assistant; the server keeps only a keyed hash of the code and when it was sent. The server keeps your email, name, sign-in times, when the app was last open, a progress summary per device (stages passed, stars, XP, practice days, calm mode),
          feedback you send, staff messages and which you read, and, if you turn on reminders, your push subscription (linked to your account so staff can message you). If you join the leagues, your nickname, league and league XP (total and weekly) are shown to other students in your league (nickname only). Answers, notes and highlights stay on your phone. Only the teaching assistant sees this data; it
          is not sold or shared. Hosting: Supabase (EU) and Vercel. To delete your data, email {CONTACT}. Data is deleted at the end of the semester.
        </p>
      </section>

      <p className="mt-4 text-center">
        <Link href="/login" className="text-accent underline">
          למסך הכניסה
        </Link>
      </p>
      <Copyright />
    </main>
  );
}
