// Student app: how the app works. The map, stages and stars, daily practice, XP, the streak and
// Fourier's faces, how the screens look after practising or not, the evening notifications, and notes.
// Every example is drawn with the real components and made-up numbers.
import Image from "next/image";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Copyright, TopBar, card } from "@/components/ui";
import { MapHero } from "@/components/RoadmapView";
import { StreakAlarm } from "@/components/StreakAlarm";
import { Fourier } from "@/components/Fourier";
import { NotesHowTo } from "@/components/Notes";
import { LeagueMedal } from "@/components/LeagueMedal";
import { LEAGUES, SPLIT_WEEKS } from "@/lib/leagues";
import { GOLD_STREAK, JUMP_SIZE, PASS, STAGE_QUIZ, DAILY_SIZE, dayOf, mascotState, streak, week, XP_NEW_STAR, XP_REPEAT } from "@/lib/roadmap";
import { reminderFor } from "@/lib/streakReminder";
import { appName, previewCourse, shopEnabled, studentCourse } from "@/lib/mode";
import { OPEN_MIN_STREAK, PRICES, REVIVE_MAX_GAP, REVIVE_STEP, REVIVE_WITHIN } from "@/lib/shop";
import { CHEST_TAPS, PRIZES, SAVE_HOURS } from "@/lib/chest";
import { MAX_PHOTOS, OPEN_CLOSE_MIN, OPEN_SOLVE_MIN } from "@/lib/openQuestion";
import { tabsFor, type Tab } from "@/lib/tabs";
import { staffViewer } from "@/lib/server/staff";

export const dynamic = "force-dynamic";

function shift(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + n);
  return dayOf(d);
}

function Section({ id, icon, title, children }: { id: string; icon: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className={`${card} mt-4 scroll-mt-16 p-4`}>
      <h2 className="flex items-center gap-2 text-lg font-bold text-accent">
        <span aria-hidden>{icon}</span>
        {title}
      </h2>
      <div className="mt-2 space-y-2 text-[15px] leading-relaxed">{children}</div>
    </section>
  );
}

/** A phone notification as it shows on the lock screen (a drawing, not a real notification). */
function PhoneNotification({ title, body, time }: { title: string; body: string; time: string }) {
  return (
    <div className="phone-notif flex gap-3 rounded-2xl p-3">
      <Image src="/icons/fourier-192.png" alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-[12px] opacity-75">
          <span className="font-semibold">{appName()}</span>
          <span className="ms-auto">{time}</span>
        </div>
        <div className="text-[15px] font-bold">{title}</div>
        <div className="text-[14px] leading-snug">{body}</div>
      </div>
    </div>
  );
}

/** What each tab of the bottom bar holds. */
const TAB_TEXT: Record<Tab["key"], string> = {
  map: "היחידות והשלבים, התרגול היומי, הסטריק, הודעות מהצוות ותיבות פרס שמחכות לכם.",
  sheet: "כל החומר של הקורס במקום אחד, עם חיפוש, ההערות שלכם ו-PDF.",
  shop: "קונים עם ה-XP שצברתם: החייאת סטריק, פתיחת כל השלבים והשאלה הפתוחה של השבוע.",
  leagues: "התחרות על XP שמצטבר משבוע לשבוע, עם כינוי.",
  settings: "המדריך הזה, תצוגה וצלילים, תזכורת, למידה רגועה, החשבון ותיבה לביקורת.",
};

export default async function GuidePage() {
  const slug = studentCourse();
  if (!slug) notFound();
  const staff = !!(await staffViewer().catch(() => null));
  // Students read about the shop once it is on in their course; staff also while it is only in the staging course.
  const preview = previewCourse();
  const shop = shopEnabled(slug) || (staff && !!preview && shopEnabled(preview));
  const today = dayOf(new Date());
  const title = appName();
  const lastDays = (n: number, from: number) => Array.from({ length: n }, (_, i) => shift(today, from - i));

  // Four made-up phones: practised today with a 5 day streak, not yet today (4 day streak in danger),
  // the streak broke yesterday, and 5 days away.
  const examples = [
    { days: lastDays(5, 0), xp: 340, caption: "תרגלתם היום: הסטריק דולק, פורייה זהוב (מ-3 ימים ברצף)." },
    { days: lastDays(4, -1), xp: 260, caption: "עוד לא תרגלתם היום: פורייה דואג, ויש שעון מעורר עם ספירה לאחור עד חצות." },
    { days: lastDays(3, -2), xp: 180, caption: "הסטריק נשבר אתמול: פורייה עצוב. תרגול אחד מתחיל רצף חדש." },
    { days: lastDays(2, -5), xp: 90, caption: "5 ימים בלי תרגול: פורייה... גולגולת. תרגול אחד מחיה אותו." },
  ].map((e) => {
    const face = mascotState(e.days, today);
    const run = streak(e.days, today);
    return { ...e, face, run, done: e.days.includes(today) };
  });

  const atRisk = reminderFor({ last_day: shift(today, -1), streak: 4 }, today);
  const broke = reminderFor({ last_day: shift(today, -2), streak: 0 }, today);

  const faces: { mood: "happy" | "worried" | "sad" | "dead"; gold?: boolean; text: string }[] = [
    { mood: "happy", text: "תרגלתם היום" },
    { mood: "happy", gold: true, text: `${GOLD_STREAK}+ ימים ברצף` },
    { mood: "worried", text: "הסטריק בסכנה" },
    { mood: "sad", text: "הסטריק נשבר" },
    { mood: "dead", text: "4+ ימים בלי תרגול" },
  ];

  return (
    <main>
      <TopBar back="/settings" title="מדריך לאפליקציה" />

      <nav className={`${card} p-3 text-[15px]`}>
        <div className="mb-1 text-sm font-semibold text-muted">בדף הזה</div>
        <ol className="grid grid-cols-2 gap-x-3 gap-y-1 text-accent">
          <li><a href="#menu">🧭 התפריט למטה</a></li>
          <li><a href="#map">🗺 המפה והשלבים</a></li>
          <li><a href="#finish">🏁 כשמסיימים שלב</a></li>
          <li><a href="#daily">🎯 תרגול יומי ו-XP</a></li>
          <li><a href="#leagues">🏆 ליגות</a></li>
          {shop && <li><a href="#shop">🛒 תיבות פרס, חנות ושאלה פתוחה</a></li>}
          <li><a href="#streak">🔥 הסטריק ופורייה</a></li>
          <li><a href="#screens">📱 איך המסך נראה</a></li>
          <li><a href="#notify">🔔 התראות</a></li>
          <li><a href="#notes">📝 הערות בסיכום</a></li>
          <li><a href="#calm">🌿 למידה רגועה</a></li>
          <li><a href="#more">📄 PDF ועוד</a></li>
        </ol>
      </nav>

      <Section id="menu" icon="🧭" title="התפריט למטה">
        <p>בתחתית המסך יש סרגל שעובר בין כל חלקי האפליקציה. הוא נעלם רק באמצע שלב או תרגול.</p>
        <ul className="space-y-2">
          {tabsFor(slug, shop).map((t) => (
            <li key={t.key} className="flex items-start gap-3">
              <span className="w-14 shrink-0 rounded-xl bg-accent-soft py-1.5 text-center text-accent">
                <span className="block text-[20px] leading-none" aria-hidden>{t.icon}</span>
                <span className="mt-1 block text-[11.5px] font-semibold leading-none">{t.label}</span>
              </span>
              <span className="min-w-0 flex-1 text-[14.5px] leading-snug">{TAB_TEXT[t.key]}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="map" icon="🗺" title="המפה, היחידות והשלבים">
        <p>המסך הראשי הוא מפה. כל <b>יחידה</b> היא נושא בקורס (למשל מכפלה פנימית או קונבולוציה), ובכל יחידה יש כמה <b>שלבים</b> בעיגולים לאורך השביל.</p>
        <ul className="list-disc space-y-1 ps-5">
          <li><b>שלב</b> מתחיל בכרטיסים קצרים עם החומר (הגדרות, נוסחאות, דוגמאות והנפשות), ואחריו בוחן של עד {STAGE_QUIZ} שאלות.</li>
          <li>עוברים שלב עם <b>{PASS}% ומעלה</b>, ואז נפתח השלב שאחריו במפה. השלב שעכשיו מסומן ב“המשיכו!”. השלב הראשון במפה תמיד פתוח, וכל שלב שכבר עברתם נשאר פתוח.</li>
          <li><b>סוגי שאלות:</b> אמריקאיות, <b>נכון או לא נכון</b> (בעיקר על ניסוחי משפטים: מה בדיוק הם דורשים), ו<b>התאמה</b>: נוגעים בפריט ואז ביעד שלו, ונמתח חוט ביניהם. בהתאמה צריך שכל החוטים יהיו נכונים.</li>
          <li><b>שאלות חישוב:</b> על שאלה שצריך בשבילה דף ועט מופיעה הערה. אם אין לכם עכשיו, אפשר לדלג עליה בשלבים ובתרגול היומי, והיא לא נספרת.</li>
          <li><b>כוכבים:</b> ⭐ על מעבר, ⭐⭐ מ-70%, ⭐⭐⭐ מ-90%. אפשר לחזור לשלב ולשפר, והתוצאה הטובה נשמרת.</li>
          <li><b>קפיצה ליחידה:</b> ביחידה נעולה יש כפתור קפיצה. {JUMP_SIZE} שאלות על החומר שמדלגים עליו, חלקן קשות יותר מהרגיל, וצריך את כולן נכון. מי שעובר מדלג ישר לשם.</li>
        </ul>
      </Section>

      <Section id="finish" icon="🏁" title="כשמסיימים שלב">
        <p>אחרי הבוחן מופיעות התוצאות: כמה עניתם נכון, כמה כוכבים וכמה XP. לפעמים מגיעים לפניהן עוד מסכים:</p>
        <ul className="list-disc space-y-1 ps-5">
          <li><b>🔥 הסטריק:</b> אחרי התרגול הראשון של היום הלהבה נדלקת והרצף עולה.</li>
          {shop && <li><b>🎁 תיבת פרס:</b> כשעוברים שלב בפעם הראשונה. <a href="#shop" className="text-accent underline">מה יש בה</a></li>}
          <li><b>🏆 סוף יחידה:</b> כשעוברים את השלב האחרון שנשאר ביחידה, פורייה הולך ליחידה הבאה.</li>
        </ul>
        <p>משם ממשיכים בכפתור “לשלב הבא”, או חוזרים למפה.</p>
      </Section>

      <Section id="daily" icon="🎯" title="תרגול יומי ונקודות XP">
        <p><b>תרגול יומי</b> הוא {DAILY_SIZE} שאלות מהשלבים שכבר עברתם. נושאים שבהם טעיתם יותר חוזרים יותר, כדי שהחומר יישאר טרי.</p>
        <p><b>⚡ XP:</b> כל תשובה נכונה שווה 10 נקודות, וכל סיום של שלב או תרגול שווה עוד 5. ה-XP המלא ניתן על דברים חדשים: שלב שעוברים בפעם הראשונה, קפיצה שהצליחה, והתרגול היומי הראשון של היום.{shop && <> בוסט מתיבת פרס מגדיל את זה לכמה דקות, ואת ה-XP אפשר לבזבז ב<a href="#shop" className="text-accent underline">חנות</a>.</>}</p>
        <p><b>חזרות:</b> חזרה על שלב שכבר עברתם, תרגול יומי נוסף באותו יום, או ניסיון שלא עבר, שווים עד {XP_REPEAT} XP. שיפור של שלב מוסיף {XP_NEW_STAR} XP על כל כוכב חדש.{shop && <> בוסט מתיבת פרס לא חל על חזרות.</>}</p>
      </Section>

      <Section id="leagues" icon="🏆" title="ליגות: רימן, לבג ופורייה">
        <p>
          בלשונית <b>ליגות</b> בוחרים כינוי ומצטרפים. ה-XP שלכם בליגה <b>מצטבר משבוע לשבוע</b>, ובכל שבוע נוסף אליו מה שצברתם <b>מראשון עד רביעי</b>. ברביעי בחצות 5 הראשונים לפי הניקוד המצטבר עולים ליגה ו-5 האחרונים יורדים. <b>בחמישי ובשישי</b> צריך לתרגל כדי לשמור על הליגה: מי שפספס יום ולא החיה את הסטריק עד סוף יום ראשון יורד ליגה אחת. שבת שפספסתם לא מורידה ליגה. מי שצבר הכי הרבה XP באותו שבוע בכל ליגה הוא המנצח של השבוע: ביום חמישי מתפרסמת הודעה עם פורייה הזהוב, והמנצח מקבל מדליה בצבע הליגה ליד הכינוי (כל ניצחון מוסיף מדליה).
        </p>
        <div className="mt-2 flex items-end justify-around text-center text-[12.5px]">
          {([1, 2, 3] as const).map((l) => (
            <div key={l} className="flex flex-col items-center gap-1">
              <LeagueMedal league={l} size={48 + l * 8} />
              <span>{LEAGUES[l].name}</span>
              <span className="text-muted">{LEAGUES[l].metal}</span>
            </div>
          ))}
        </div>
        <p className="text-[13.5px] text-muted">בטבלה רואים רק כינויים. מי שבלמידה רגועה לא משתתף בליגות. גם אנשי הצוות יכולים להצטרף ולהתחרות.{today < SPLIT_WEEKS && " הכללים האלה מתחילים ביום ראשון 3.1. עד אז התחרות נמשכת עד מוצאי שבת, בלי תנאי הסטריק."}</p>
      </Section>

      {shop && (
        <Section id="shop" icon="🛒" title="תיבות פרס, החנות והשאלה הפתוחה">
          <p>
            <b>תיבת פרס 🎁:</b> כשעוברים שלב במפה בפעם הראשונה מקבלים תיבה. {CHEST_TAPS} הקשות פותחות אותה, ובפנים בוסט XP אקראי: {PRIZES.map((z) => `פי ${z.x} ל-${z.min} דקות (${Math.round(z.chance * 100)}%)`).join(", ")}. בזמן שהבוסט רץ כל תשובה נכונה שווה יותר (לא בחזרות על שלבים שכבר עברתם). התוספת נכנסת ל-XP וליתרה בחנות, ולא נספרת בליגה. תיבה שלא פתחתם מחכה במפה.
          </p>
          <p>
            <b>מתי להפעיל:</b> אחרי הפתיחה בוחרים אם להפעיל את הבוסט מיד או לשמור אותו. בוסט שמור מחכה {SAVE_HOURS} שעות מרגע הפתיחה, בכפתור במפה ובחנות תחת “מה יש לכם עכשיו”, ואם לא הפעלתם אותו עד אז הוא נעלם. רק בוסט אחד רץ בכל רגע: בוסטים לא מוכפלים זה בזה, וחזק לא מחליף חלש. יש לכם כמה? אתם בוחרים מה קודם, ומה שמפעילים בזמן שבוסט אחר רץ מתחיל מיד אחריו.
          </p>
          <p>
            ב<b>חנות</b> (בסרגל למטה, או מהכרטיס במפה) קונים דברים עם ה-XP שצברתם. קנייה יורדת רק מה<b>יתרה</b> בחנות: ה-XP במפה ובליגה לא יורד.
          </p>
          <ul className="list-disc space-y-1 ps-5">
            <li><b>החייאת סטריק (מ-{PRICES.revive} XP):</b> אם פספסתם עד {REVIVE_MAX_GAP} ימים, אפשר להחזיר את הרצף עד {REVIVE_WITHIN} ימים אחרי שנשבר. כל החייאה מייקרת את הבאה ב-{REVIVE_STEP} XP.</li>
            <li><b>פתיחת כל השלבים ({PRICES.unlock} XP):</b> כל המפה נפתחת, בלי לעבור שלב אחרי שלב. קונים פעם אחת.</li>
            <li><b>שאלה פתוחה של השבוע ({PRICES.open} XP לכל שאלה):</b> שאלה ממבחן. רואים אותה רק אחרי שפותחים אותה, ומרגע הפתיחה יש <b>{OPEN_CLOSE_MIN} דקות</b> לשלוח תשובה אחת, כתובה או בצילום (עד {MAX_PHOTOS} תמונות). מומלץ לפתור ב-{OPEN_SOLVE_MIN} דקות, הזמן שהשאלה בנויה עליו, ולהשאיר {OPEN_CLOSE_MIN - OPEN_SOLVE_MIN} לצילום מסודר. המתרגל בודק ונותן ציון, הערה ו-XP. לא הגשתם בזמן? ה-XP חוזר ליתרה, אבל את אותה שאלה אי אפשר לפתוח שוב. היא פתוחה רק למי שיש <b>סטריק של {OPEN_MIN_STREAK} ימים ומעלה</b>.</li>
          </ul>
          <p>
            <b>שימו לב:</b> הגישה לשאלה הפתוחה נקנית לכל שאלה בנפרד. גם אם שילמתם על השאלה הקודמת, על שאלה חדשה משלמים שוב.
          </p>
          <p>ה-XP שמקבלים על שאלה פתוחה נכנס ליתרה ואפשר לקנות איתו בחנות, אבל הוא לא נספר בליגה השבועית. כשעולה שאלה חדשה מופיעה הודעה בראש המפה, ומי שהפעיל תזכורות מקבל גם התראה.</p>
        </Section>
      )}

      <Section id="streak" icon="🔥" title="הסטריק ופורייה">
        <ul className="list-disc space-y-1 ps-5">
          <li>יום נספר לסטריק כשמסיימים <b>תרגול אחד</b> באותו יום: שלב, תרגול יומי או קפיצה. גם בלי לעבור.</li>
          <li>הסטריק נשבר ב<b>חצות</b> של יום בלי תרגול. השורה “סטריק שבועי” מראה ✓ על כל יום של השבוע שבו תרגלתם.</li>
          {shop && <li><b>נשבר?</b> אם פספסתם עד {REVIVE_MAX_GAP} ימים, אפשר להחיות אותו ב<a href="#shop" className="text-accent underline">חנות</a>.</li>}
          <li>לפני התרגול הראשון פורייה מחכה לכם בשמחה, ומהיום השני הוא מתחיל לדאוג.</li>
          <li>כשהסטריק בסכנה מופיע במפה שעון מעורר עם ספירה לאחור עד חצות, ונשמע צלצול פעם אחת ביום (אפשר לכבות צלילים בהגדרות).</li>
        </ul>
        <div className="mt-3 grid grid-cols-5 gap-1 text-center text-[12px]">
          {faces.map((f) => (
            <div key={f.text} className="flex flex-col items-center gap-1">
              <Fourier mood={f.mood} gold={f.gold} size={52} />
              <span className="leading-tight">{f.text}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section id="screens" icon="📱" title="איך המסך נראה: תרגלתם או לא">
        <p className="text-muted">דוגמאות עם מספרים לדוגמה. אצלכם מופיעים המספרים שלכם.</p>
        <div className="space-y-5">
          {examples.map((e, i) => (
            <figure key={i} className="guide-example">
              <MapHero title={title} subtitle="מפת הלמידה · אנליזה הרמונית" run={e.run} xp={e.xp} doneToday={e.done} face={e.face} weekDays={week(e.days, today)} today={today} />
              {i === 1 && <StreakAlarm streak={e.run} href="#" preview={(2 * 3600 + 14 * 60 + 9) * 1000} />}
              <figcaption className="mt-1.5 text-[14px] text-muted">{e.caption}</figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section id="notify" icon="🔔" title="התראות בערב">
        <p>
          אפשר להפעיל תזכורת בהגדרות (או בהצעה שמופיעה במפה). היא מגיעה <b>בערב, בסביבות 19:00</b>, ורק אם עוד לא תרגלתם באותו יום. ככה היא נראית בטלפון:
        </p>
        <div className="phone-lock space-y-2 rounded-3xl p-3">
          {atRisk && <PhoneNotification title={atRisk.title} body={atRisk.body} time="19:02" />}
          {broke && <PhoneNotification title={broke.title} body={broke.body} time="19:01" />}
        </div>
        <p className="text-[13.5px] text-muted">
          גם הודעות מהצוות (למשל “יצא עדכון” או תזכורת אישית) מגיעות כהתראה למי שהפעיל, ומופיעות ככרטיס בראש המפה לכולם.
        </p>
        <p className="text-[13.5px] text-muted">
          הראשונה מגיעה כשהסטריק עומד להישבר הלילה, והשנייה ביום אחרי שהוא נשבר. אם תרגלתם כבר, לא מגיע כלום. השרת יודע רק מתי תרגלתם לאחרונה ואת אורך הסטריק, לא תשובות או ציונים.
        </p>
      </Section>

      <Section id="notes" icon="📝" title="הערות והדגשות בסיכום">
        <p>
          בדף הסיכום לוחצים <b>“לעריכה והוספת הערות”</b>. מתחת לכל קופסה מופיעים “הוספת הערה” ו“הדגשה”. ההערות וההדגשות שלכם בלבד: הן נשמרות בטלפון הזה, ואף אחד אחר לא רואה אותן.
        </p>
        <NotesHowTo />
      </Section>

      <Section id="calm" icon="🌿" title="למידה רגועה">
        <p>
          לא בקטע של סטריקים ותחרות? בהגדרות אפשר להפעיל <b>למידה רגועה</b>: בלי סטריק, בלי שעון מעורר ותזכורות, ומחוץ לתחרות. המפה, השלבים, הכוכבים והסיכום נשארים, ובראש המפה מופיע קיצור לדף הסיכום. מתקדמים מתי שרוצים, ואפשר לחזור למצב הרגיל בכל רגע בלי לאבד כלום.
        </p>
      </Section>

      <Section id="more" icon="📄" title="PDF, התקדמות וחשבון">
        <ul className="list-disc space-y-1 ps-5">
          <li><b>תמונות</b> (איורים בסיכום{shop ? " ותמונות של השאלה הפתוחה" : ""}): נוגעים בתמונה והיא נפתחת על כל המסך.</li>
          <li><b>PDF:</b> בדף הסיכום יש כפתור PDF, להורדה ולהדפסה (בצבע או בשחור לבן).</li>
          <li><b>ההתקדמות</b> (כוכבים, XP, סטריק ונושאים חלשים) נשמרת בחשבון שלכם, אז היא מחכה לכם בכל טלפון או מחשב שתיכנסו ממנו. גם אם תרגלתם בשני טלפונים בלי אינטרנט, הכל מתאחד בלי לאבד ובלי לספור פעמיים. המתרגל רואה סיכום (באיזה שלב אתם, כוכבים, XP, סטריק וימי תרגול, מכל המכשירים יחד), לא את התשובות.</li>
          <li><b>ביקורת:</b> בהגדרות יש תיבה ששולחת הודעה ישירות למתרגל.</li>
          <li><b>התקנה:</b> כדאי להוסיף את האפליקציה למסך הבית (בתפריט הדפדפן: “הוספה למסך הבית”), ככה היא נפתחת כמו אפליקציה רגילה וההתראות עובדות.</li>
          <li>בהגדרות: מצב כהה, אנימציות, צלילים, תזכורת, למידה רגועה, איפוס התקדמות והתנתקות.</li>
        </ul>
      </Section>
      {staff && (
        <Section id="staff" icon="🧑‍🏫" title="לצוות בלבד">
          <ul className="list-disc space-y-1 ps-5">
            <li><b>מסך הצוות</b> (בהגדרות): סטטיסטיקה, הודעות, ביקורות ורשימת הקורס.</li>
            <li><b>ליגות:</b> אפשר להצטרף ולהתחרות כמו כולם, או רק לצפות. בלשונית הליגות לוחצים על מדליה כדי לראות כל אחת משלוש הליגות.</li>
            <li><b>כינוי לא מתאים:</b> במסך הצוות ← סטטיסטיקה ← פותחים את הסטודנט ← “איפוס כינוי”.</li>
            <li><b>הודעות:</b> לכל הסטודנטים, לסטודנט מסוים או לאנשי צוות. התראה לטלפון מגיעה רק למי שהפעיל תזכורות, וכרטיס בראש המפה מגיע לכולם.</li>
            {shop && <li><b>שאלה פתוחה:</b> במסך הצוות ← “שאלה פתוחה” מפרסמים שאלה, קוראים את התשובות ונותנים ציון ו-XP. בפרסום נשלחת הודעה לכל הסטודנטים (בתצוגה המקדימה, כשיש קורס כזה, רק אליכם).</li>}
            <li><b>עריכת הסיכום:</b> בדף הסיכום “עריכת הדף”. השינוי מופיע אצל כל הסטודנטים.</li>
          </ul>
        </Section>
      )}
      <Copyright full />
    </main>
  );
}
