"use client";

// Student app, the shop: the XP balance, a streak revival, opening every stage, and
// the weekly open question (paid again for each question, graded by staff). Revival and unlock are bought
// on the phone (shop.ts) and reach the account at the next cloud sync; the open question is paid on the
// server, which checks the balance on the account's whole record.
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useProgress } from "./StudentProgress";
import { Fourier } from "./Fourier";
import { Md, MdInline } from "./Md";
import { btn, card, field } from "./ui";
import { buyItem, readProgress, writeProgress } from "@/lib/localProgress";
import { cloudOwner, syncCloud } from "@/lib/cloudSync";
import { cleanProgress, mergeProgress } from "@/lib/cloudProgress";
import { balance, hasUnlockAll, PRICES, reviveOffer, spentXp, streakDays } from "@/lib/shop";
import { dayOf, streak } from "@/lib/roadmap";
import { MAX_ANSWER, MAX_PHOTOS, MAX_PHOTO_BYTES, type MyAnswer, type OpenQuestion } from "@/lib/openQuestion";

function useToday(): string | null {
  return useSyncExternalStore(
    () => () => {},
    () => dayOf(new Date()),
    () => null,
  );
}

/** Shrinks a photo on the phone (longest side 1600px, JPEG) so it uploads fast and fits the limit. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const q of [0.82, 0.68, 0.5]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= MAX_PHOTO_BYTES) return blob;
  }
  throw new Error("התמונה גדולה מדי");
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

/** A button that asks once more before spending XP. */
function BuyButton({ label, price, can, onBuy }: { label: string; price: number; can: boolean; onBuy: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <button
      type="button"
      disabled={!can}
      className={`shop-price w-full rounded-2xl px-4 py-3 text-[16px] font-bold transition active:translate-y-[2px]`}
      onClick={() => {
        if (!sure) return setSure(true);
        setSure(false);
        onBuy();
      }}
      onBlur={() => setSure(false)}
    >
      {sure ? `בטוחים? לחצו שוב כדי לשלם ${price} XP` : label}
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
  const unlockedAll = hasUnlockAll(p);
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
            {spentXp(p) > 0 ? `הרווחתם ${p.xp ?? 0} XP, ${spentXp(p)} מהם כבר בחנות. ` : ""}קניות יורדות רק מהיתרה: ה-XP בליגות ובמפה לא משתנה.
          </div>
        </div>
        <Fourier mood={done ? "cheer" : "happy"} size={76} className="hero-fourier shrink-0" />
      </div>

      {done && (
        <div key={done.key} className={`${card} shop-bought p-3 text-center text-[15px] font-semibold`} role="status">
          🎉 {done.text}
        </div>
      )}
      {error && (
        <p className="rounded-xl px-3 py-2 text-[14px]" style={{ background: "color-mix(in srgb, var(--c-important) 14%, transparent)" }} role="alert">
          {error}
        </p>
      )}

      <Item
        icon="❤️‍🔥"
        title="החייאת סטריק"
        price={PRICES.revive}
        action={offer ? <BuyButton label={`החייאה ב-${PRICES.revive} XP`} price={PRICES.revive} can={left >= PRICES.revive} onBuy={() => buy("revive", `הסטריק חזר לחיים: ${offer.after} ימים ברצף!`)} /> : undefined}
      >
        {offer ? (
          <>
            פספסתם {offer.missing.length === 1 ? "יום אחד" : `${offer.missing.length} ימים`} והסטריק של {offer.lost} ימים נשבר. החייאה ממלאת את {offer.missing.length === 1 ? "היום שפוספס" : "הימים שפוספסו"} ומחזירה רצף של{" "}
            <b>{offer.after}</b> ימים.
            {left < PRICES.revive && <span className="block">חסרים לכם {PRICES.revive - left} XP.</span>}
          </>
        ) : run > 0 ? (
          `הסטריק שלכם חי (${run} ימים), אין מה להחיות. אם יום יתפספס, אפשר יהיה להחיות אותו כאן עד יומיים אחרי.`
        ) : (
          `אם הסטריק נשבר (עד ${3} ימים שפוספסו), אפשר להחיות אותו כאן עד יומיים אחרי.`
        )}
      </Item>

      <Item
        icon="🔓"
        title="פתיחת כל השלבים"
        price={PRICES.unlock}
        action={unlockedAll ? undefined : <BuyButton label={`פתיחה ב-${PRICES.unlock} XP`} price={PRICES.unlock} can={left >= PRICES.unlock} onBuy={() => buy("unlock", "כל השלבים במפה פתוחים!")} />}
      >
        {unlockedAll ? (
          <>
            ✓ כל השלבים במפה פתוחים לכם.{" "}
            <Link href={`/c/${slug}`} className="font-semibold text-accent underline">
              למפה
            </Link>
          </>
        ) : (
          <>
            כל שלב במפה נפתח מיד, בלי לעבור את השלבים שלפניו ובלי מבחני קפיצה. הכוכבים וההתקדמות נשארים כמו שהם.
            {left < PRICES.unlock && <span className="block">חסרים לכם {PRICES.unlock - left} XP.</span>}
          </>
        )}
      </Item>

      <OpenQuestionBox slug={slug} question={question} answered={answered} signedIn={signedIn} left={left} onSent={() => router.refresh()} />

      {mine.length > 0 && (
        <section className="space-y-2">
          <h2 className="mt-4 text-[15px] font-semibold text-muted">התשובות שלי</h2>
          {mine.map((a) => (
            <AnswerCard key={a.id} a={a} />
          ))}
        </section>
      )}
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
              // eslint-disable-next-line @next/next/no-img-element
              <img key={n} src={`/api/open/photo/${a.id}/${n}`} alt={`תמונה ${n + 1}`} className="h-28 rounded-lg ring-1 ring-line" />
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
  onSent,
}: {
  slug: string;
  question: OpenQuestion | null;
  answered: MyAnswer | undefined;
  signedIn: boolean;
  left: number;
  onSent: () => void;
}) {
  const [text, setText] = useState("");
  const [photos, setPhotos] = useState<{ blob: Blob; url: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sure, setSure] = useState(false);

  if (!question)
    return (
      <Item icon="📝" title="שאלה פתוחה של השבוע" price={PRICES.open}>
        כל שבוע עולה כאן שאלה פתוחה ממבחן. שולחים תשובה (כתובה או צילום של דף), והמתרגל בודק ונותן ציון ו-XP לפי התשובה. התשלום הוא לכל שאלה בנפרד. השאלה הבאה תעלה בקרוב.
      </Item>
    );

  async function addPhotos(files: FileList | null) {
    setError(null);
    if (!files) return;
    try {
      const room = MAX_PHOTOS - photos.length;
      const out: { blob: Blob; url: string }[] = [];
      for (const f of [...files].slice(0, room)) {
        const blob = await shrink(f);
        out.push({ blob, url: URL.createObjectURL(blob) });
      }
      setPhotos((ps) => [...ps, ...out]);
    } catch (e) {
      setError((e as Error).message || "לא הצלחנו לקרוא את התמונה");
    }
  }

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
      photos.forEach((ph, n) => form.set(`photo${n}`, ph.blob, `photo${n}.jpg`));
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

  const can = signedIn && left >= PRICES.open && (text.trim().length > 0 || photos.length > 0) && !busy;
  return (
    <section className={`${card} rise overflow-hidden`}>
      <div className="open-q-head px-4 py-3 text-white">
        <div className="text-[12.5px] opacity-90">📝 שאלה פתוחה של השבוע{question.source ? ` · ${question.source}` : ""}</div>
        <div className="text-lg font-bold"><MdInline>{question.title}</MdInline></div>
        <div className="text-[12.5px] opacity-90">
          שליחה: ⚡ {PRICES.open} · ציון טוב: עד ⚡ {question.max_xp}
          {question.closes_at ? ` · פתוחה עד ${new Date(question.closes_at).toLocaleDateString("he-IL", { day: "numeric", month: "numeric" })}` : ""}
        </div>
      </div>
      <div className="p-4">
        <Md>{question.body}</Md>
        {answered ? (
          <p className="mt-3 rounded-xl bg-accent-soft px-3 py-2 text-[14px]">
            {answered.status === "graded" ? `✓ נבדק: ציון ${answered.score}, קיבלתם ${answered.xp} XP. פרטים למטה.` : "✓ התשובה שלכם נשלחה ומחכה לבדיקה. כשהיא תיבדק תגיע הודעה."}
          </p>
        ) : !signedIn ? (
          <p className="mt-3 text-[14px] text-muted">כדי לשלוח תשובה צריך להיות מחוברים עם חשבון האוניברסיטה.</p>
        ) : (
          <div className="mt-3 space-y-2">
            <textarea
              className={`${field} min-h-36 text-[15px]`}
              placeholder="כתבו כאן את התשובה, או צלמו את הדף שלכם"
              value={text}
              maxLength={MAX_ANSWER}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="flex flex-wrap items-center gap-2">
              {photos.map((ph, n) => (
                <span key={ph.url} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ph.url} alt={`תמונה ${n + 1}`} className="h-20 rounded-lg ring-1 ring-line" />
                  <button
                    type="button"
                    className="absolute -top-2 -end-2 flex h-6 w-6 items-center justify-center rounded-full bg-card text-[13px] ring-1 ring-line"
                    aria-label="הסרת התמונה"
                    onClick={() => setPhotos((ps) => ps.filter((_, k) => k !== n))}
                  >
                    ✕
                  </button>
                </span>
              ))}
              {photos.length < MAX_PHOTOS && (
                <label className={`${btn.soft} cursor-pointer text-[14px]`}>
                  📷 צירוף צילום ({photos.length}/{MAX_PHOTOS})
                  <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => void addPhotos(e.target.files)} />
                </label>
              )}
            </div>
            {error && (
              <p className="rounded-xl px-3 py-2 text-[14px]" style={{ background: "color-mix(in srgb, var(--c-important) 14%, transparent)" }} role="alert">
                {error}
              </p>
            )}
            <button
              type="button"
              disabled={!can}
              className="shop-price w-full rounded-2xl px-4 py-3 text-[16px] font-bold transition active:translate-y-[2px]"
              onClick={() => (sure ? void send() : setSure(true))}
              onBlur={() => setSure(false)}
            >
              {busy ? "שולח..." : sure ? `בטוחים? אפשר לשלוח רק פעם אחת. לחצו שוב (${PRICES.open} XP)` : `שליחה לבדיקה ב-${PRICES.open} XP`}
            </button>
            <p className="text-[13px] text-muted">התשלום הוא על השאלה הזאת בלבד. בכל שאלה חדשה משלמים שוב. ה-XP שתקבלו על התשובה נכנס ליתרה בחנות, אבל לא נספר בליגה.</p>
            {left < PRICES.open && <p className="text-[13px] text-muted">חסרים לכם {PRICES.open - left} XP. כל שאלה נכונה בשלבים ובתרגול היומי שווה 10.</p>}
          </div>
        )}
      </div>
    </section>
  );
}
