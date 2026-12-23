// Sign-in with a code sent by email, for anyone on the course list: students whose Google sign-in does
// not work, and staff whose address is not a Google account (tauex).
import { redirect } from "next/navigation";
import { emailCodeEnabled } from "@/lib/emailCode";
import { safeNext } from "@/lib/googleAuth";
import { appName } from "@/lib/mode";
import { CodeForm } from "./CodeForm";

export const dynamic = "force-dynamic";

export default async function CodeLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const q = await searchParams;
  const next = safeNext(q.next);
  if (!emailCodeEnabled()) redirect(`/login?next=${encodeURIComponent(next)}`);
  return (
    <main className="flex min-h-[80vh] flex-col justify-center">
      <div className="text-center text-3xl font-bold text-accent">{appName()}</div>
      <p className="mt-2 text-center text-muted">כניסה עם קוד למייל</p>
      <p className="mt-3 text-center text-[14px] leading-relaxed text-muted">
        כותבים את המייל של האוניברסיטה, ומקבלים אליו קוד חד פעמי. נכנסים לאותו חשבון כמו עם Google, עם כל ההתקדמות.
      </p>
      <CodeForm next={next} />
      <p className="mt-8 text-center text-[13px]">
        <a href={`/login?next=${encodeURIComponent(next)}`} className="text-muted underline">
          חזרה לכניסה עם Google
        </a>
      </p>
    </main>
  );
}
