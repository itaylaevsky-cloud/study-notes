// Shown when the server can't read the study tables yet, with the step that fixes it.
import { Notice } from "./ui";
import { NotConfiguredError, isSchemaNotExposed } from "@/lib/server/db";

export function SetupNeeded({ error }: { error: unknown }) {
  if (error instanceof NotConfiguredError) {
    return (
      <Notice tone="error" title="האפליקציה עוד לא מחוברת למסד הנתונים">
        ב-Vercel, בפרויקט של האפליקציה הזו: Settings, ואז Environment Variables. צריך את SUPABASE_URL ואת SUPABASE_SECRET_KEY של פרויקט ה-Supabase שלה, מסומנים ל-Production. אחרי הוספה או שינוי: Deployments, ואז Redeploy (משתנים חדשים נכנסים רק בבנייה הבאה).
      </Notice>
    );
  }
  if (/invalid api key|no api key|jwt/i.test(error instanceof Error ? error.message : String(error))) {
    return (
      <Notice tone="error" title="Supabase לא מקבל את המפתח">
        ב-Supabase, בפרויקט של האפליקציה הזו: Project Settings, ואז API Keys. להעתיק את ה-Secret key (מתחיל ב-sb_secret_). ב-Vercel: Settings, ואז Environment Variables, להדביק אותו ב-SUPABASE_SECRET_KEY בלי רווחים, ולבדוק ש-SUPABASE_URL שייך לאותו פרויקט Supabase. בסוף: Deployments, ואז Redeploy.
      </Notice>
    );
  }
  if (isSchemaNotExposed(error)) {
    return (
      <Notice tone="error" title="צריך לפתוח את הסכמה study ב-Supabase">
        ב-Supabase, בפרויקט של האפליקציה הזו: Project Settings, ואז Data API. בשדה Exposed schemas להוסיף את study ולשמור. אחרי דקה לרענן את הדף.
      </Notice>
    );
  }
  return (
    <Notice tone="error" title="שגיאה בקריאת הנתונים">
      {error instanceof Error ? error.message : String(error)}
    </Notice>
  );
}
