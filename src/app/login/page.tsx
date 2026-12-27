// The only open page. Student app with Google set up: "sign in with the university account",
// a code by email when that is set up, and the
// app password tucked under "כניסת מתרגל" when it is set. Otherwise the password field alone.
import { passwordEnabled } from "@/lib/auth";
import { emailCodeEnabled } from "@/lib/emailCode";
import { googleEnabled, loginError, safeNext } from "@/lib/googleAuth";
import { appName, studentCourse } from "@/lib/mode";
import { Copyright, btn } from "@/components/ui";
import { PasswordForm } from "./PasswordForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const q = await searchParams;
  const google = googleEnabled();
  const password = passwordEnabled();
  const error = loginError(q.error);
  const next = safeNext(q.next);

  return (
    <main className="flex min-h-[80vh] flex-col justify-center">
      <div className="text-center text-3xl font-bold text-accent">{appName()}</div>
      {google ? (
        <>
          <p className="mt-2 text-center text-muted">כניסה עם חשבון האוניברסיטה</p>
          <a
            href={`/api/auth/google?next=${encodeURIComponent(next)}`}
            className={`${btn.primary} mt-8 flex w-full`}
          >
            כניסה עם Google של האוניברסיטה
          </a>
          <p className="mt-3 text-center text-[14px] text-muted">
            בוחרים את החשבון שמסתיים ב-<span dir="ltr">@mail.tau.ac.il</span> (המייל של הסטודנטים).
          </p>
          {emailCodeEnabled() && (
            <>
              <a href={`/login/code?next=${encodeURIComponent(next)}`} className={`${btn.ghost} mt-5 flex w-full`}>
                כניסה עם קוד למייל
              </a>
              <p className="mt-2 text-center text-[14px] text-muted">
                הכניסה עם Google לא עובדת? נשלח קוד למייל של האוניברסיטה.
              </p>
            </>
          )}
          <p className="mt-3 text-center text-[13px]">
            <a href={`/api/auth/google?any=1&next=${encodeURIComponent(next)}`} className="text-muted underline">
              סגל עם חשבון Google אחר? כניסה מכאן
            </a>
          </p>
          {error && (
            <p className="mt-4 text-center text-[15px]" style={{ color: "var(--c-important)" }}>
              {error}
            </p>
          )}
          {password && (
            <details className="mt-10">
              <summary className="cursor-pointer text-center text-[14px] text-muted">כניסת מתרגל</summary>
              <div className="mt-3">
                <PasswordForm autoFocus={false} />
              </div>
            </details>
          )}
        </>
      ) : (
        <>
          <p className="mt-2 text-center text-muted">{studentCourse() ? "כניסה עם הסיסמה של האפליקציה" : "כניסה עם סיסמה, או עם הקוד שקיבלתם"}</p>
          <div className="mt-8">
            <PasswordForm placeholder={studentCourse() ? undefined : "סיסמה או קוד"} />
          </div>
        </>
      )}
      {studentCourse() && (
        <>
          <p className="mt-6 text-center text-[13px]">
            <a href="/privacy" className="text-muted underline">מדיניות פרטיות</a>
          </p>
          <Copyright />
        </>
      )}
    </main>
  );
}
