// Shown when the server can't read the study tables yet, with the step that fixes it.
import { Notice } from "./ui";
import { NotConfiguredError, isSchemaNotExposed } from "@/lib/server/db";

export function SetupNeeded({ error }: { error: unknown }) {
  if (error instanceof NotConfiguredError) {
    return (
      <Notice tone="error" title="האפליקציה עוד לא מחוברת למסד הנתונים">
        ב-Vercel, בפרויקט study-notes: Settings, ואז Environment Variables. צריך להוסיף את SUPABASE_URL ואת SUPABASE_SECRET_KEY (אותם ערכים כמו בפרויקט recipe-book), ואז Redeploy.
      </Notice>
    );
  }
  if (isSchemaNotExposed(error)) {
    return (
      <Notice tone="error" title="צריך לפתוח את הסכמה study ב-Supabase">
        ב-Supabase, בפרויקט recipe-book: Project Settings, ואז Data API. בשדה Exposed schemas להוסיף את study ולשמור. אחרי דקה לרענן את הדף.
      </Notice>
    );
  }
  return (
    <Notice tone="error" title="שגיאה בקריאת הנתונים">
      {error instanceof Error ? error.message : String(error)}
    </Notice>
  );
}
