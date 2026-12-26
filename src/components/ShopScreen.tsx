"use client";

// Student app, the shop: the XP balance, what the student has now (boosts, open stages), a streak revival, opening every stage, and
// the weekly open question (paid again for each question, graded by staff). Revival and unlock are bought
// on the phone (shop.ts) and reach the account at the next cloud sync; the open question (OpenQuestion.tsx)
// is paid on the server, needs a streak of 3 days or more, and checks the balance on the account's whole record.
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useProgress } from "./StudentProgress";
import { Fourier } from "./Fourier";
import { Md, MdInline } from "./Md";
import { OpenQuestionCard } from "./OpenQuestion";
import { btn, card } from "./ui";
import { buyItem } from "@/lib/localProgress";
import { syncCloud } from "@/lib/cloudSync";
import { balance, hasUnlockAll, OPEN_MIN_STREAK, openStreakMissing, PRICES, REVIVE_MAX_GAP, REVIVE_STEP, REVIVE_WITHIN, reviveOffer, revivePrice, spentXp, streakDays, whyNoRevive } from "@/lib/shop";
import { dayOf, streak } from "@/lib/roadmap";
import { MAX_PHOTOS, OPEN_CLOSE_MIN, OPEN_SOLVE_MIN, type MyAnswer, type OpenQuestion } from "@/lib/openQuestion";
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

export function ShopScreen({ slug, question, mine, now, signedIn }: { slug: string; question: OpenQuestion | null; mine: MyAnswer[]; now: string; signedIn: boolean }) {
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

  // Brings back the XP of a question whose time ran out, and the state of the clock when the page came from
  // the phone's memory (a tap on "back").
  useEffect(() => {
    if (signedIn) void syncCloud(slug).then(() => router.refresh());
  }, [slug, signedIn, router]);

  function buy(item: "revive" | "unlock", text: string) {
    if (!today) return;
    setError(null);
    const err = buyItem(slug, item, today);
    if (err) return setError(err);
    setDone({ text, key: Date.now() });
    void syncCloud(slug);
  }

  const sent = mine.filter((a) => a.status !== "started");
  const answered = question ? mine.find((a) => a.question_id === question.id) : undefined;

  const running = answered?.status === "started";
  const openQuestion = question ? (
    <OpenQuestionCard
      slug={slug}
      question={question}
      mine={answered}
      now={now}
      signedIn={signedIn}
      missing={today ? openStreakMissing(p, today) : null}
      canRevive={!!offer && offer.after >= OPEN_MIN_STREAK}
      poor={left < PRICES.open ? () => setNotice(tooPoor(PRICES.open, left)) : null}
    />
  ) : (
    <NoQuestion onNotice={setNotice} />
  );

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

      {running && openQuestion}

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
          `אם הסטריק נשבר (עד ${REVIVE_MAX_GAP} ימים שפוספסו), אפשר להחיות אותו כאן עד ${REVIVE_WITHIN} ימים אחרי.`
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

      {!running && openQuestion}

      {sent.length > 0 && (
        <section className="space-y-2">
          <h2 className="mt-4 text-[15px] font-semibold text-muted">התשובות שלי</h2>
          {sent.map((a) => (
            <AnswerCard key={a.id} a={a} />
          ))}
        </section>
      )}
      {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}
    </div>
  );
}

function AnswerCard({ a }: { a: MyAnswer }) {
  if (a.status === "expired")
    return (
      <div className={`${card} flex items-center gap-2 p-3 text-[14px]`}>
        <span className="min-w-0 flex-1 truncate font-semibold"><MdInline>{a.title}</MdInline></span>
        <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-[13px]">⌛ לא הוגשה, ה-XP הוחזר</span>
      </div>
    );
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

/** Between questions: what the weekly open question is. */
function NoQuestion({ onNotice }: { onNotice: (n: NoticeText) => void }) {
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
      כל שבוע עולה כאן שאלה פתוחה ממבחן. מרגע שפותחים אותה יש {OPEN_CLOSE_MIN} דקות לשלוח תשובה (כתובה או עד {MAX_PHOTOS} צילומים של הדף): {OPEN_SOLVE_MIN} לפתרון ועוד {OPEN_CLOSE_MIN - OPEN_SOLVE_MIN} לצילום מסודר. המתרגל בודק ונותן ציון ו-XP לפי התשובה. היא נפתחת עם סטריק של {OPEN_MIN_STREAK} ימים ומעלה. התשלום הוא לכל שאלה בנפרד.
    </Item>
  );
}
