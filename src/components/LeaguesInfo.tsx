// Student app: what the leagues are, how to move up, and how winners are announced. Shown while the
// leagues are locked, and folded under the board afterwards. No hooks, so the guide can use it too.
import { Fourier } from "./Fourier";
import { LeagueMedal } from "./LeagueMedal";
import { LEAGUES, MOVE, SPLIT_WEEKS, type LeagueId } from "@/lib/leagues";

export function WinMedals({ wins, size = 17 }: { wins: LeagueId[]; size?: number }) {
  if (!wins.length) return null;
  const shown = wins.slice(-4);
  return (
    <span className="win-medals" aria-label={`${wins.length} זכיות`}>
      {shown.map((l, i) => (
        <LeagueMedal key={i} league={l} size={size} />
      ))}
      {wins.length > shown.length && <span className="more">+{wins.length - shown.length}</span>}
    </span>
  );
}

function Step({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 text-2xl leading-none" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="text-[16px] font-bold text-accent">{title}</h3>
        <div className="mt-0.5 text-[14.5px] leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

/** Shown until the weeks with the two parts begin. */
export function NewRulesNote({ today }: { today: string }) {
  if (today >= SPLIT_WEEKS) return null;
  return (
    <div className="rounded-xl bg-accent-soft p-3 text-[14px] leading-relaxed">
      <b className="text-accent">✨ כללים חדשים מיום ראשון 3.1</b>
      <br />
      לניקוד המצטבר ייכנס ה-XP מראשון עד רביעי, ובחמישי ובשישי מתרגלים כדי לא לרדת ליגה. השבוע הזה עוד לפי הכללים הישנים: התחרות עד מוצאי שבת, בלי תנאי הסטריק.
    </div>
  );
}

export function LeaguesInfo({ shop = false, today }: { shop?: boolean; today: string }) {
  return (
    <div className="space-y-4">
      <NewRulesNote today={today} />
      <Step icon="🏆" title="שלוש ליגות">
        <div className="my-2 flex items-end justify-center gap-3">
          {([1, 2, 3] as LeagueId[]).map((l) => (
            <div key={l} className="text-center">
              <LeagueMedal league={l} size={40 + l * 8} className="mx-auto" />
              <div className="mt-0.5 text-[12.5px] font-semibold">{LEAGUES[l].short}</div>
            </div>
          ))}
        </div>
        <b>ליגת רימן</b> (ארד), <b>ליגת לבג</b> (כסף) ו<b>ליגת פורייה</b> (זהב). כולם מתחילים ברימן, ובכל ליגה מתחרים רק מול מי שנמצא באותה ליגה.
      </Step>
      <Step icon="⚡" title="צוברים XP">
        ה-XP שלכם בליגה <b>מצטבר משבוע לשבוע</b> ולא מתאפס. בכל שבוע נוסף ה-XP שצברתם מיום ראשון ועד סוף יום רביעי. מקבלים XP על כל תשובה נכונה בשלבים חדשים, בתרגול היומי הראשון של היום ובקפיצות שהצליחו. חזרה על שלב שכבר עברתם שווה רק מעט.{shop ? " XP שקיבלתם על השאלה הפתוחה של השבוע ותוספת XP מתיבות פרס לא נספרים בליגה, וקניות בחנות לא מורידות ממנה." : ""}
      </Step>
      <Step icon="⬆️" title="עולים ויורדים ליגה">
        ברביעי בחצות {MOVE} הראשונים בכל ליגה לפי הניקוד המצטבר (מי שצבר XP) עולים ליגה, ו-{MOVE} האחרונים יורדים. בליגה של 10 משתתפים או פחות יורדים רק מי שלא צברו XP בכלל. מפורייה אין לאן לעלות, ומרימן לא יורדים.
      </Step>
      <Step icon="🔥" title="חמישי ושישי: שומרים על הליגה">
        אחרי שהתחרות נסגרת צריך לתרגל <b>גם בחמישי וגם בשישי</b>. מי שפספס יום יורד ליגה אחת, ומי שבדיוק עלה חוזר לליגה הקודמת.{shop ? " פספסתם? אפשר להחיות את הסטריק בחנות עד סוף יום ראשון, והליגה נשמרת." : ""} שבת שפספסתם לא מורידה ליגה. מי שכבר ירד השבוע בגלל הטבלה לא יורד פעם נוספת, ומרימן לא יורדים.
      </Step>
      <Step icon="🥇" title="המנצחים של השבוע">
        <div className="my-2 flex items-center gap-3 rounded-xl p-2.5 text-white" style={{ background: "linear-gradient(135deg, #d99a00, #8f5a00)" }}>
          <Fourier mood="cheer" gold size={46} className="shrink-0" />
          <div className="text-[13.5px] leading-snug">
            <b>🏆 הזוכים של השבוע בליגות</b>
            <br />
            🥇 ליגת פורייה: פרסבל
          </div>
        </div>
        מי שצבר הכי הרבה XP באותו שבוע בכל ליגה הוא המנצח של השבוע, גם אם הוא לא במקום הראשון בטבלה. ביום חמישי בבוקר מתפרסמת הודעה עם פורייה הזהוב והשמות של המנצחים, והמנצחים מקבלים מדליה בצבע הליגה שלהם ליד הכינוי בטבלה. כל ניצחון נוסף מוסיף עוד מדליה:
        <div dir="rtl" className="mt-2 flex items-center rounded-xl bg-black/5 px-3 py-2 text-[15px] font-semibold">
          גאוס הגדול
          <WinMedals wins={[1, 2, 2]} size={19} />
          <span className="ms-auto text-[12.5px] font-normal text-muted">לדוגמה</span>
        </div>
      </Step>
      <Step icon="🙈" title="רק כינוי">
        בטבלה מופיע רק הכינוי שבחרתם, לא השם. מי שבמצב למידה רגועה לא משתתף בליגות ולא מופיע בהן.
      </Step>
    </div>
  );
}
