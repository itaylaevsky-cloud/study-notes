"use client";

// Student app, the shop: the XP balance, what the student has now (boosts, open stages), a streak revival, opening every stage, and
// the weekly open question (paid again for each question, graded by staff). Revival and unlock are bought
// on the phone (shop.ts) and reach the account at the next cloud sync; the open question is paid on the
// server, needs a streak of 3 days or more, and checks the balance on the account's whole record.
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useProgress } from "./StudentProgress";
import { Fourier } from "./Fourier";
import { Md, MdInline } from "./Md";
import { appendPhotos, PhotoPicker, QuestionPhotos, type Photo } from "./PhotoPicker";
import { btn, card, field } from "./ui";
import { buyItem, readProgress, writeProgress } from "@/lib/localProgress";
import { cloudOwner, syncCloud } from "@/lib/cloudSync";
import { cleanProgress, mergeProgress } from "@/lib/cloudProgress";
import { balance, hasUnlockAll, OPEN_MIN_STREAK, openStreakMissing, PRICES, REVIVE_MAX_GAP, REVIVE_STEP, reviveOffer, revivePrice, spentXp, streakDays, whyNoRevive } from "@/lib/shop";
import { dayOf, streak } from "@/lib/roadmap";
import { MAX_ANSWER, MAX_PHOTOS, type MyAnswer, type OpenQuestion } from "@/lib/openQuestion";
import { MyThings } from "./SavedBoosts";
import { ZoomImage } from "./ZoomImage";

function useToday(): string | null {
  return useSyncExternalStore(
    () => () => {},
    () => dayOf(new Date()),
    () => null,
  );
}

function Item({
  icon,
  title,
  price,
  children,
  action,
}: {
  icon: string;
  title: string;
  price: number;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className={`${card} rise p-4`}>
      <div className="flex items-start gap-3">
        <span className="shop-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl" aria-hidden>
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[17px] font-bold text-accent">{title}</span>
            <span className="ms-auto shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-[13px] font-semibold tabular-nums">⚡ {price}</span>
          </div>
          <div className="mt-1 text-[14px] text-muted">{children}</div>
        </div>
      </div>
      {action && <div className="mt-3">{action}</div>}
    </section>
  );
}

type NoticeText = { title: string; text: string };

/** A sheet from the bottom that says why a purchase is not possible (or not needed) right now. */
function Notice({ notice, onClose }: { notice: NoticeText; onClose: () => void }) {
  return (
    <div className="shop-notice fixed inset-0 !m-0 z-50 flex items-end justify-center p-4" role="dialog" aria-modal="true" aria-label={notice.title} onClick={onClose}>
      <div className={`${card} shop-notice-card flex w-full max-w-md flex-col items-center p-5 text-center shadow-xl`} onClick={(e) => e.stopPropagation()}>
        <Fourier mood="happy" size={72} />
        <div className="mt-2 text-[18px] font-bold text-accent">{notice.title}</div>
        <p className="mt-1 text-[15px]">{notice.text}</p>
        <button type="button" autoFocus className={`${btn.primary} mt-4 w-full`} onClick={onClose}>
          הבנתי
        </button>
      </div>
    </div>
  );
}

/** Not enough XP: how much is missing and how to earn it. */
function tooPoor(price: number, left: number): NoticeText {
  return { title: "עוד קצת XP", text: `המחיר הוא ${price} XP ויש לכם ${left}. חסרים ${price - left}. כל תשובה נכונה בשלבים חדשים ובתרגול היומי הראשון של היום שווה 10.` };
}

/**
 * A button that asks once more before spending XP. When buying makes no sense now (`blocked`) it looks
 * quieter but still answers: a tap says why.
 */
function BuyButton({ label, price, blocked, onBlocked, onBuy }: { label: string; price: number; blocked: NoticeText | null; onBlocked: (n: NoticeText) => void; onBuy: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <button
      type="button"
      className={`shop-price ${blocked ? "off" : ""} w-full rounded-2xl px-4 py-3 text-[16px] font-bold transition active:translate-y-[2px]`}
      onClick={() => {
        if (blocked) return onBlocked(blocked);
        if (!sure) return setSure(true);
        setSure(false);
        onBuy();
      }}
      onBlur={() => setSure(false)}
    >
      {sure && !blocked ? `בטוחים? לחצו שוב כדי לשלם ${price} XP` : label}
    </button>
  );
}

export function ShopScreen({ slug, question, mine, signedIn }: { slug: string; question: OpenQuestion | null; mine: MyAnswer[]; signedIn: boolean }) {
  const p = useProgress(slug);
  const today = useToday();
  const router = useRouter();
  const left = balance(p);
  const offer = today ? reviveOffer(p, today) : null;
  const run = today ? streak(streakDays(p), today) : 0;
  const revive = revivePrice(p);
  const unlockedAll = hasUnlockAll(p);
  const [notice, setNotice] = useState<NoticeText | null>(null);
  const [done, setDone] = useState<{ text: string; key: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  function buy(item: "revive" | "unlock", text: string) {
    if (!today) return;
    setError(null);
    const err = buyItem(slug, item, today);
    if (err) return setError(err);
    setDone({ text, key: Date.now() });
    void syncCloud(slug);
  }

  const answered = question ? mine.find((a) => a.question_id === question.id) : undefined;

  return (
    <div className="space-y-3 pb-4">
      <div className="student-hero rise mt-1 flex items-center gap-3 rounded-2xl px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="text-[13px] opacity-85">היתרה שלכם</div>
          <div className="mt-0.5 text-3xl font-bold tabular-nums">⚡ {left} XP</div>
          <div className="mt-1 text-[12.5px] opacity-85">
            {spentXp(p) > 0 ? `הרווחתם ${p.xp ?? 0} XP והוצאתם ${spentXp(p)} בחנות. ` : ""}קניות יורדות רק מהיתרה: ה-XP בליגות ובמפה לא משתנה.
          </div>
        </div>
        <Fourier mood={done ? "cheer" : "happy"} size={76} className="hero-fourier shrink-0" />
      </div>

      {done && (
        <div key={done.key} className={`${card} shop-bought p-3 text-center text-[15px] font-semibold`} role="status">
          🎉 {done.text}{" "}
          <Link href={`/c/${slug}`} className="text-accent underline">
            למפה
          </Link>
        </div>
      )}
      {error && (
        <p className="rounded-xl px-3 py-2 text-[14px]" style={{ background: "color-mix(in srgb, var(--c-important) 14%, transparent)" }} role="alert">
          {error}
        </p>
      )}

      <MyThings slug={slug} unlockedAll={unlockedAll} />

      <Item
        icon="❤️‍🔥"
        title="החייאת סטריק"
        price={revive}
        action={
          today && (
            <BuyButton
              label={`החייאה ב-${revive} XP`}
              price={revive}
              blocked={!offer ? { title: run > 0 ? "הסטריק שלכם בסדר גמור" : "אין סטריק להחיות", text: whyNoRevive(p, today) } : left < revive ? tooPoor(revive, left) : null}
              onBlocked={setNotice}
              onBuy={() => offer && buy("revive", `הסטריק חזר לחיים: ${offer.after} ימים ברצף!`)}
            />
          )
        }
      >
        {offer ? (
          <>
            פספסתם {offer.missing.length === 1 ? "יום אחד" : `${offer.missing.length} ימים`} והסטריק של {offer.lost} ימים נשבר. החייאה ממלאת את {offer.missing.length === 1 ? "היום שפוספס" : "הימים שפוספסו"} ומחזירה רצף של{" "}
            <b>{offer.after}</b> ימים.
          </>
        ) : (
          `אם הסטריק נשבר (עד ${REVIVE_MAX_GAP} ימים שפוספסו), אפשר להחיות אותו כאן עד יומיים אחרי.`
        )}
        <span className="block">כל החייאה מייקרת את הבאה ב-{REVIVE_STEP} XP.</span>
      </Item>

      {/* Bought once: after that there is nothing to sell, so the item is gone. */}
      {!unlockedAll && (
        <Item
          icon="🔓"
          title="פתיחת כל השלבים"
          price={PRICES.unlock}
          action={
            <BuyButton
              label={`פתיחה ב-${PRICES.unlock} XP`}
              price={PRICES.unlock}
              blocked={left < PRICES.unlock ? tooPoor(PRICES.unlock, left) : null}
              onBlocked={setNotice}
              onBuy={() => buy("unlock", "כל השלבים במפה פתוחים!")}
            />
          }
        >
          כל שלב במפה נפתח מיד, בלי לעבור את השלבים שלפניו ובלי מבחני קפיצה. הכוכבים וההתקדמות נשארים כמו שהם.
        </Item>
      )}

      <OpenQuestionBox slug={slug} question={question} answered={answered} signedIn={signedIn} left={left} missing={today ? openStreakMissing(p, today) : null} canRevive={!!offer && offer.after >= OPEN_MIN_STREAK} onNotice={setNotice} onSent={() => router.refresh()} />

      {mine.length > 0 && (
        <section className="space-y-2">
          <h2 className="mt-4 text-[15px] font-semibold text-muted">התשובות שלי</h2>
          {mine.map((a) => (
            <AnswerCard key={a.id} a={a} />
          ))}
        </section>
      )}
      {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}
    </div>
  );
}

function AnswerCard({ a }: { a: MyAnswer }) {
  return (
    <div className={`${card} p-3`}>
      <div className="flex items-center gap-2 text-[14px]">
        <span className="min-w-0 flex-1 truncate font-semibold"><MdInline>{a.title}</MdInline></span>
        {a.status === "graded" ? (
          <span className="shrink-0 rounded-full px-2.5 py-0.5 text-[13px] font-semibold tabular-nums" style={{ background: "color-mix(in srgb, var(--good) 18%, transparent)" }}>
            {a.score}/100 · ⚡ +{a.xp}
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-[13px]">⏳ ממתינה לבדיקה</span>
        )}
      </div>
      {a.feedback && (
        <div className="mt-2 rounded-xl bg-accent-soft px-3 py-2 text-[14px]">
          <div className="text-[12.5px] font-semibold text-muted">הערת הבודק</div>
          <Md>{a.feedback}</Md>
        </div>
      )}
      <details className="mt-2 text-[13.5px]">
        <summary className="cursor-pointer text-muted">התשובה ששלחתם</summary>
        {a.body && <p className="mt-1 whitespace-pre-wrap">{a.body}</p>}
        {a.photos > 0 && (
          <div className="mt-2 flex gap-2 overflow-x-auto">
            {Array.from({ length: a.photos }, (_, n) => (
              <ZoomImage key={n} src={`/api/open/photo/${a.id}/${n}`} alt={`תמונה ${n + 1}`} className="h-28 rounded-lg ring-1 ring-line" buttonClassName="shrink-0" />
            ))}
          </div>
        )}
      </details>
    </div>
  );
}

function OpenQuestionBox({
  slug,
  question,
  answered,
  signedIn,
  left,
  missing,
  canRevive,
  onNotice,
  onSent,
}: {
  slug: string;
  question: OpenQuestion | null;
  answered: MyAnswer | undefined;
  signedIn: boolean;
  left: number;
  /** Days missing from the streak the question needs (0 = open, null = not known yet). */
  missing: number | null;
  /** A streak revival on sale would be enough to open it. */
  canRevive: boolean;
  onNotice: (n: NoticeText) => void;
  onSent: () => void;
}) {
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sure, setSure] = useState(false);

  if (!question)
    return (
      <Item
        icon="📝"
        title="שאלה פתוחה של השבוע"
        price={PRICES.open}
        action={
          <BuyButton
            label="לשאלה של השבוע"
            price={PRICES.open}
            blocked={{ title: "עוד אין שאלה פתוחה", text: "המתרגל עוד לא פרסם שאלה חדשה. כשתעלה שאלה תופיע הודעה בראש המפה, ואפשר לשמור בינתיים את ה-XP." }}
            onBlocked={onNotice}
            onBuy={() => {}}
          />
        }
      >
        כל שבוע עולה כאן שאלה פתוחה ממבחן. שולחים תשובה (כתובה או עד {MAX_PHOTOS} צילומים של הדף), והמתרגל בודק ונותן ציון ו-XP לפי התשובה. היא נפתחת עם סטריק של {OPEN_MIN_STREAK} ימים ומעלה. התשלום הוא לכל שאלה בנפרד.
      </Item>
    );

  async function send() {
    setBusy(true);
    setError(null);
    try {
      // The server checks the balance on the account's record, so bring this phone's record there first.
      await syncCloud(slug);
      const owner = cloudOwner(slug);
      if (!owner) throw new Error("ההתקדמות עוד לא סונכרנה עם החשבון. בדקו שאתם מחוברים לאינטרנט ונסו שוב.");
      const form = new FormData();
      form.set("course", slug);
      form.set("question", String(question!.id));
      form.set("owner", owner);
      form.set("data", JSON.stringify(readProgress(slug)));
      form.set("body", text.trim());
      appendPhotos(form, photos);
      const res = await fetch("/api/open", { method: "POST", body: form });
      const a = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(a.error ?? "השליחה נכשלה");
      const cloud = cleanProgress(a.data);
      if (cloud) writeProgress(slug, mergeProgress(readProgress(slug), cloud));
      setText("");
      setPhotos([]);
      onSent();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
      setSure(false);
    }
  }

  // Whoever already answered keeps seeing the question.
  const locked = !answered && missing !== 0;
  const blocked =
    left < PRICES.open ? tooPoor(PRICES.open, left) : !text.trim() && !photos.length ? { title: "עוד אין תשובה", text: `כתבו תשובה, או צלמו את הדף שלכם (עד ${MAX_PHOTOS} תמונות), ואז שלחו.` } : null;
  return (
    <section className={`${card} rise overflow-hidden`}>
      <div className="open-q-head px-4 py-3 text-white">
        <div className="text-[12.5px] opacity-90">📝 שאלה פתוחה של השבוע{question.source ? ` · ${question.source}` : ""}</div>
        <div className="text-lg font-bold"><MdInline>{question.title}</MdInline></div>
        <div className="text-[12.5px] opacity-90">
          שליחה: ⚡ {PRICES.open} · ציון טוב: עד ⚡ {question.max_xp}
          {question.closes_at ? ` · פתוחה עד ${new Date(question.closes_at).toLocaleDateString("he-IL", { day: "numeric", month: "numeric", timeZone: "Asia/Jerusalem" })}` : ""}
        </div>
      </div>
      <div className="p-4">
        {!locked && question.body && <Md>{question.body}</Md>}
        {!locked && <QuestionPhotos id={question.id} count={question.photos} />}
        {locked ? (
          <OpenLock slug={slug} missing={missing} canRevive={canRevive} />
        ) : answered ? (
          <p className="mt-3 rounded-xl bg-accent-soft px-3 py-2 text-[14px]">
            {answered.status === "graded" ? `✓ נבדק: ציון ${answered.score}, קיבלתם ${answered.xp} XP. פרטים למטה.` : "✓ התשובה שלכם נשלחה ומחכה לבדיקה. כשהיא תיבדק תגיע הודעה."}
          </p>
        ) : !signedIn ? (
          <p className="mt-3 text-[14px] text-muted">כדי לשלוח תשובה צריך להיות מחוברים עם חשבון האוניברסיטה.</p>
        ) : (
          <div className="mt-3 space-y-2">
            <textarea
              className={`${field} min-h-36 text-[15px]`}
              placeholder={`כתבו כאן את התשובה, או צרפו עד ${MAX_PHOTOS} תמונות של הדף שלכם`}
              value={text}
              maxLength={MAX_ANSWER}
              onChange={(e) => setText(e.target.value)}
            />
            <PhotoPicker photos={photos} onChange={setPhotos} />
            {error && (
              <p className="rounded-xl px-3 py-2 text-[14px]" style={{ background: "color-mix(in srgb, var(--c-important) 14%, transparent)" }} role="alert">
                {error}
              </p>
            )}
            <button
              type="button"
              disabled={busy}
              className={`shop-price ${blocked ? "off" : ""} w-full rounded-2xl px-4 py-3 text-[16px] font-bold transition active:translate-y-[2px]`}
              onClick={() => (blocked ? onNotice(blocked) : sure ? void send() : setSure(true))}
              onBlur={() => setSure(false)}
            >
              {busy ? "שולח..." : sure && !blocked ? `בטוחים? אפשר לשלוח רק פעם אחת. לחצו שוב (${PRICES.open} XP)` : `שליחה לבדיקה ב-${PRICES.open} XP`}
            </button>
            <p className="text-[13px] text-muted">התשלום הוא על השאלה הזאת בלבד. בכל שאלה חדשה משלמים שוב. ה-XP שתקבלו על התשובה נכנס ליתרה בחנות, אבל לא נספר בליגה.</p>
          </div>
        )}
      </div>
    </section>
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
