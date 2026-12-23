"use client";

// The weekly open question in the shop (student app). Before the purchase only its title shows, with a
// warning sheet about the clock; buying it (/api/open/start) brings the question and starts the clock, which
// runs on the server and so survives closing the app. When it ends with nothing sent, the XP comes back.
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Md, MdInline } from "./Md";
import { appendPhotos, PhotoPicker, QuestionPhotos, type Photo } from "./PhotoPicker";
import { btn, card, field } from "./ui";
import { readProgress, writeProgress } from "@/lib/localProgress";
import { cloudOwner, syncCloud } from "@/lib/cloudSync";
import { cleanProgress, mergeProgress } from "@/lib/cloudProgress";
import { clock } from "@/lib/chest";
import { OPEN_MIN_STREAK, PRICES } from "@/lib/shop";
import { closesAt, MAX_ANSWER, MAX_PHOTOS, OPEN_CLOSE_MIN, OPEN_GRACE_SEC, OPEN_SOLVE_MIN, type MyAnswer, type OpenQuestion } from "@/lib/openQuestion";

const NOT_SYNCED = "ההתקדמות עוד לא סונכרנה עם החשבון. בדקו שאתם מחוברים לאינטרנט ונסו שוב.";

function ErrorLine({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl px-3 py-2 text-[14px]" style={{ background: "color-mix(in srgb, var(--c-important) 14%, transparent)" }} role="alert">
      {children}
    </p>
  );
}

/** The open question's card, when there is one. */
export function OpenQuestionCard({
  slug,
  question,
  mine,
  now,
  signedIn,
  missing,
  canRevive,
  poor,
}: {
  slug: string;
  question: OpenQuestion;
  /** The student's own row for this question. */
  mine: MyAnswer | undefined;
  /** The server's clock when the page was made. */
  now: string;
  signedIn: boolean;
  /** Days missing from the streak the question needs (0 = open, null = not known yet). */
  missing: number | null;
  /** A streak revival on sale would be enough to open it. */
  canRevive: boolean;
  /** Opens the "not enough XP" sheet; null when there is enough. */
  poor: (() => void) | null;
}) {
  return (
    // overflow-clip and not hidden: the clock inside is sticky.
    <section className={`${card} rise overflow-clip`}>
      <div className="open-q-head px-4 py-3 text-white">
        <div className="text-[12.5px] opacity-90">📝 שאלה פתוחה של השבוע{question.source ? ` · ${question.source}` : ""}</div>
        <div className="text-lg font-bold">
          <MdInline>{question.title}</MdInline>
        </div>
        <div className="text-[12.5px] opacity-90">
          פתיחה: ⚡ {PRICES.open} · ציון טוב: עד ⚡ {question.max_xp}
          {question.closes_at ? ` · אפשר לפתוח עד ${new Date(question.closes_at).toLocaleDateString("he-IL", { day: "numeric", month: "numeric", timeZone: "Asia/Jerusalem" })}` : ""}
        </div>
      </div>
      <div className="p-4">
        {mine?.status === "started" ? (
          <Solving key={mine.id} slug={slug} question={question} answer={mine} now={now} />
        ) : mine?.status === "expired" ? (
          <p className="rounded-xl bg-accent-soft px-3 py-2 text-[14.5px]">
            ⌛ הזמן נגמר בלי הגשה, אז {PRICES.open} ה-XP חזרו ליתרה שלכם. את השאלה הזאת כבר אי אפשר להגיש, ונתראה בשאלה הבאה.
          </p>
        ) : mine ? (
          <>
            <QuestionText question={question} />
            <p className="mt-3 rounded-xl bg-accent-soft px-3 py-2 text-[14px]">
              {mine.status === "graded" ? `✓ נבדק: ציון ${mine.score}, קיבלתם ${mine.xp} XP. פרטים למטה.` : "✓ התשובה שלכם נשלחה ומחכה לבדיקה. כשהיא תיבדק תגיע הודעה."}
            </p>
          </>
        ) : missing !== 0 ? (
          <OpenLock slug={slug} missing={missing} canRevive={canRevive} />
        ) : !signedIn ? (
          <p className="text-[14px] text-muted">כדי לפתוח את השאלה צריך להיות מחוברים עם חשבון האוניברסיטה.</p>
        ) : (
          <Buy slug={slug} questionId={question.id} poor={poor} />
        )}
      </div>
    </section>
  );
}

function QuestionText({ question }: { question: OpenQuestion }) {
  return (
    <>
      {question.body && <Md>{question.body}</Md>}
      <QuestionPhotos id={question.id} count={question.photos} />
    </>
  );
}

/** Before the purchase: what opening it means, and a sheet that says it again before the clock starts. */
function Buy({ slug, questionId, poor }: { slug: string; questionId: number; poor: (() => void) | null }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setBusy(true);
    setError(null);
    try {
      // The server checks the balance on the account's record, so bring this phone's record there first.
      await syncCloud(slug);
      const owner = cloudOwner(slug);
      if (!owner) throw new Error(NOT_SYNCED);
      const res = await fetch("/api/open/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ course: slug, question: questionId, owner, data: readProgress(slug) }),
      });
      const a = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(a.error ?? "הפתיחה נכשלה. נסו שוב.");
      const cloud = cleanProgress(a.data);
      if (cloud) writeProgress(slug, mergeProgress(readProgress(slug), cloud));
      // The question comes with the new page, which takes the place of this sheet; it stays busy until then.
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-[14.5px]">
        🔒 את השאלה רואים רק אחרי שפותחים אותה. מרגע הפתיחה יש לכם <b>{OPEN_CLOSE_MIN} דקות להגיש</b> תשובה, כתובה או בצילום של הדף (עד {MAX_PHOTOS} תמונות). מומלץ לפתור ב-{OPEN_SOLVE_MIN} דקות ולהשאיר {OPEN_CLOSE_MIN - OPEN_SOLVE_MIN} לצילום מסודר.
      </p>
      <button type="button" className={`shop-price ${poor ? "off" : ""} w-full rounded-2xl px-4 py-3 text-[16px] font-bold transition active:translate-y-[2px]`} onClick={poor ?? (() => setAsking(true))}>
        פתיחת השאלה ב-{PRICES.open} XP
      </button>
      <p className="text-[13px] text-muted">התשלום הוא על השאלה הזאת בלבד. בכל שאלה חדשה משלמים שוב. ה-XP שתקבלו על התשובה נכנס ליתרה בחנות, אבל לא נספר בליגה.</p>
      {/* On the body: the card is animated and clipped, and would cut the sheet. */}
      {asking &&
        createPortal(
          <div className="shop-notice fixed inset-0 !m-0 z-50 flex items-end justify-center p-4" role="dialog" aria-modal="true" aria-label="לפני שפותחים את השאלה" onClick={() => !busy && setAsking(false)}>
            <div className={`${card} shop-notice-card w-full max-w-md p-5 shadow-xl`} onClick={(e) => e.stopPropagation()}>
              <div className="text-center text-5xl" aria-hidden>
                ⏱️
              </div>
              <div className="mt-2 text-center text-[19px] font-bold text-accent">יש לכם {OPEN_CLOSE_MIN} דקות מרגע הפתיחה</div>
              <ul className="mt-3 list-disc space-y-1.5 ps-5 text-[15px]">
                <li>
                <b>מומלץ לפתור ב-{OPEN_SOLVE_MIN} דקות.</b> זה הזמן שהשאלה בנויה עליו, ועוד {OPEN_CLOSE_MIN - OPEN_SOLVE_MIN} דקות נשארות לצילום מסודר.
              </li>
              <li>השעון מתחיל מיד וממשיך לרוץ גם אם סוגרים את האפליקציה.</li>
                <li>מגישים פעם אחת. הכינו דף ועט לפני שפותחים.</li>
                <li>
                  לא הגשתם בזמן? {PRICES.open} ה-XP חוזרים ליתרה, אבל <b>אי אפשר לפתוח את השאלה הזאת שוב</b>.
                </li>
              </ul>
              {error && (
                <div className="mt-3">
                  <ErrorLine>{error}</ErrorLine>
                </div>
              )}
              <button type="button" disabled={busy} className="shop-price mt-4 w-full rounded-2xl px-4 py-3 text-[16px] font-bold active:translate-y-[2px]" onClick={() => void open()}>
                {busy ? "פותח..." : `פותחים עכשיו (${PRICES.open} XP)`}
              </button>
              <button type="button" autoFocus disabled={busy} className={`${btn.soft} mt-2 w-full`} onClick={() => setAsking(false)}>
                עוד לא
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

/** Milliseconds until sending closes, by the server's clock (`now` is its time when the page was made). Null before the first tick. */
function useLeft(boughtAt: string, now: string): number | null {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const ahead = Date.parse(now) - Date.now();
    const end = closesAt(boughtAt).getTime();
    const tick = () => setLeft(Math.max(0, end - Date.now() - ahead));
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [boughtAt, now]);
  return left;
}

const DRAFT = (id: number) => `sn-open-draft:${id}`;

function readDraft(id: number): string {
  try {
    return localStorage.getItem(DRAFT(id)) ?? "";
  } catch {
    return "";
  }
}

function saveDraft(id: number, text: string) {
  try {
    if (text) localStorage.setItem(DRAFT(id), text);
    else localStorage.removeItem(DRAFT(id));
  } catch {}
}

/** The question while its clock runs. */
function Solving({ slug, question, answer, now }: { slug: string; question: OpenQuestion; answer: MyAnswer; now: string }) {
  const router = useRouter();
  const left = useLeft(answer.created_at, now);
  const [busy, setBusy] = useState(false);
  const over = left === 0;

  // A running question is the first thing in the shop, so show it.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Closed with nothing on its way: once the server settles it, bring back the XP and the new state.
  useEffect(() => {
    if (!over || busy) return;
    const t = setTimeout(
      () => {
        saveDraft(answer.id, "");
        void syncCloud(slug).then(() => router.refresh());
      },
      (OPEN_GRACE_SEC + 2) * 1000,
    );
    return () => clearTimeout(t);
  }, [over, busy, slug, router, answer.id, now]);

  if (left === null) return <div className="h-40" />;
  if (over && !busy) return <p className="rounded-xl bg-accent-soft px-3 py-2 text-[14.5px]">⌛ הזמן נגמר והשאלה נסגרת. עוד רגע {PRICES.open} ה-XP חוזרים ליתרה שלכם.</p>;

  // Up to here it is advised to solve; the rest is for photographing and sending.
  const solve = left - (OPEN_CLOSE_MIN - OPEN_SOLVE_MIN) * 60_000;
  const late = solve <= 0;
  return (
    <>
      <div className={`open-q-clock sticky top-16 z-10 mb-3 flex items-center gap-3 rounded-2xl px-4 py-2 shadow-md ${late ? "soon" : ""}`} role="timer">
        <span className="min-w-0 flex-1 text-[13.5px]">
          <b className="block">⏱️ נשאר לכם להגשה</b>
          {late ? "הזמן המומלץ לפתרון עבר. צלמו בצורה מסודרת ושלחו." : <span className="tabular-nums">מומלץ לסיים לפתור בעוד {clock(solve)}, ואז לצלם</span>}
        </span>
        <span className="shrink-0 text-2xl font-bold tabular-nums">{clock(left)}</span>
      </div>
      <QuestionText question={question} />
      <AnswerForm slug={slug} questionId={question.id} answerId={answer.id} busy={busy} setBusy={setBusy} />
    </>
  );
}

function AnswerForm({ slug, questionId, answerId, busy, setBusy }: { slug: string; questionId: number; answerId: number; busy: boolean; setBusy: (b: boolean) => void }) {
  const router = useRouter();
  // The text is kept on the phone, in case the app closes while the clock runs. (Drawn only on the phone.)
  const [text, setText] = useState(() => readDraft(answerId));
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const empty = !text.trim() && !photos.length;

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const owner = cloudOwner(slug);
      if (!owner) throw new Error(NOT_SYNCED);
      const form = new FormData();
      form.set("course", slug);
      form.set("question", String(questionId));
      form.set("owner", owner);
      form.set("body", text.trim());
      appendPhotos(form, photos);
      const res = await fetch("/api/open", { method: "POST", body: form });
      const a = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(a.error ?? "השליחה נכשלה. נסו שוב.");
      saveDraft(answerId, "");
      // Stays busy: the new page takes the place of this form.
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
      setSure(false);
    }
  }

  return (
    <div className="mt-3 space-y-2">
      <textarea
        className={`${field} min-h-36 text-[15px]`}
        placeholder={`כתבו כאן את התשובה, או צרפו עד ${MAX_PHOTOS} תמונות של הדף שלכם`}
        value={text}
        maxLength={MAX_ANSWER}
        onChange={(e) => {
          setText(e.target.value);
          saveDraft(answerId, e.target.value);
        }}
      />
      <PhotoPicker photos={photos} onChange={setPhotos} />
      {error && <ErrorLine>{error}</ErrorLine>}
      <button
        type="button"
        disabled={busy}
        className={`shop-price ${empty ? "off" : ""} w-full rounded-2xl px-4 py-3 text-[16px] font-bold transition active:translate-y-[2px]`}
        onClick={() => {
          if (empty) return setError(`עוד אין תשובה. כתבו אותה, או צלמו את הדף שלכם (עד ${MAX_PHOTOS} תמונות), ואז שלחו.`);
          setError(null);
          if (sure) void send();
          else setSure(true);
        }}
        onBlur={() => setSure(false)}
      >
        {busy ? "שולח..." : sure && !empty ? "בטוחים? אפשר לשלוח רק פעם אחת. לחצו שוב" : "שליחה לבדיקה"}
      </button>
    </div>
  );
}

/** In place of the question while the streak is too short: the days so far, and the way there. */
function OpenLock({ slug, missing, canRevive }: { slug: string; missing: number | null; canRevive: boolean }) {
  // The streak is only known on the phone.
  if (missing === null) return <div className="h-32" />;
  const run = OPEN_MIN_STREAK - missing;
  return (
    <div className="text-center">
      <div className="flex justify-center gap-3 text-4xl" role="img" aria-label={`${run} מתוך ${OPEN_MIN_STREAK} ימים ברצף`}>
        {Array.from({ length: OPEN_MIN_STREAK }, (_, k) => (
          <span key={k} className={`open-lock-flame ${k < run ? "on" : ""}`}>
            🔥
          </span>
        ))}
      </div>
      <div className="mt-2 text-[17px] font-bold text-accent">🔒 נפתחת עם סטריק של {OPEN_MIN_STREAK} ימים</div>
      <p className="mt-1 text-[14.5px]">
        {run === 0 ? "כרגע אין לכם רצף. " : run === 1 ? "יש לכם יום אחד ברצף. " : `יש לכם ${run} ימים ברצף. `}
        {missing === 1 ? "עוד יום אחד של תרגול והשאלה נפתחת." : `עוד ${missing} ימים של תרגול ברצף והשאלה נפתחת.`}
        {canRevive && " אפשר גם להחיות את הסטריק כאן בחנות, וזה יפתח אותה מיד."}
      </p>
      <Link href={`/c/${slug}/learn/daily`} className={`${btn.primary} mt-3 w-full`}>
        לתרגול היומי
      </Link>
    </div>
  );
}
