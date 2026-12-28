// Checks a session package before it is pushed (the Import screen), and summarises it for the preview.
// Plain module, no server imports, so it can be tested. The database function study.push_package
// checks again; this gives friendlier Hebrew messages first.
import { BOX_TYPES } from "./types";
import { widgetProblem } from "./widget";

export type PkgSummary = {
  course: string;
  session: string;
  madeBy: string;
  concepts: number;
  questions: number;
  mcq: number;
  open: number;
  sheet: "full" | "append";
  sections: number;
  widgets: number;
  figures: number;
  rulesVersion: number;
};

export type PkgCheck = { ok: true; pkg: Record<string, unknown>; summary: PkgSummary; warnings: string[] } | { ok: false; errors: string[] };

const DASHES = /[–—]/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Pull the JSON object out of what was pasted (Gemini sometimes wraps it in ```json fences or adds text around it). */
export function extractJson(text: string): unknown {
  const t = text.trim();
  const fenced = t.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : t;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("לא נמצא אובייקט JSON בטקסט שהודבק");
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch (e) {
    throw new Error("ה-JSON לא תקין: " + (e instanceof Error ? e.message : String(e)));
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown) => typeof v === "string" && v.trim().length > 0;

export function checkPackage(raw: unknown, currentRulesVersion: number): PkgCheck {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isObj(raw)) return { ok: false, errors: ["החבילה צריכה להיות אובייקט JSON"] };
  const pkg = raw;

  if (pkg.rules_version !== currentRulesVersion) {
    errors.push(`גרסת הכללים בחבילה היא ${String(pkg.rules_version)}, והגרסה הנוכחית היא ${currentRulesVersion}. העתק שוב את הכללים ל-Gemini.`);
  }
  if (pkg.made_by !== "claude" && pkg.made_by !== "gemini") errors.push("made_by חייב להיות claude או gemini");

  const course = pkg.course;
  if (!isObj(course) || !str(course.slug) || !str(course.name_he)) errors.push("חסר course עם slug ו-name_he");

  const session = pkg.session;
  if (!isObj(session)) errors.push("חסר session");
  else {
    if (session.kind !== "lecture" && session.kind !== "recitation") errors.push("session.kind חייב להיות lecture או recitation");
    if (!Number.isInteger(session.number)) errors.push("session.number חייב להיות מספר שלם");
    if (!str(session.title)) errors.push("חסר session.title");
    if (session.date && !/^\d{4}-\d{2}-\d{2}$/.test(String(session.date))) errors.push("session.date צריך להיות בפורמט YYYY-MM-DD");
  }

  const concepts = Array.isArray(pkg.concepts) ? pkg.concepts : [];
  if (!Array.isArray(pkg.concepts)) warnings.push("אין רשימת concepts");
  concepts.forEach((c, i) => {
    if (!isObj(c) || !str(c.key) || !str(c.title) || !str(c.body_md) || !str(c.topic)) errors.push(`concept ${i + 1}: חסרים key, topic, title או body_md`);
    else if (!(BOX_TYPES as readonly string[]).includes(String(c.box_type))) errors.push(`concept ${i + 1}: box_type לא מוכר (${String(c.box_type)})`);
  });

  let sheet: "full" | "append" | null = null;
  let sections = 0;
  if (isObj(pkg.cheat_sheet)) {
    sheet = "full";
    const s = pkg.cheat_sheet.sections;
    if (!Array.isArray(s)) errors.push("cheat_sheet.sections חייב להיות רשימה");
    else sections = s.length;
  } else if (isObj(pkg.cheat_sheet_append)) {
    sheet = "append";
    const s = pkg.cheat_sheet_append.sections;
    sections = Array.isArray(s) ? s.length : 0;
  } else errors.push("חסר cheat_sheet או cheat_sheet_append");

  // Interactive blocks: checked here so a bad one never reaches the sheet.
  const sheetPart = (isObj(pkg.cheat_sheet) ? pkg.cheat_sheet : isObj(pkg.cheat_sheet_append) ? pkg.cheat_sheet_append : {}) as Record<string, unknown>;
  let widgets = 0;
  let figures = 0;
  const allBlocks = [
    ...(Array.isArray(sheetPart.refresher) ? sheetPart.refresher : []),
    ...(Array.isArray(sheetPart.sections) ? sheetPart.sections : []).flatMap((sec) => (isObj(sec) && Array.isArray(sec.blocks) ? sec.blocks : [])),
  ];
  for (const b of allBlocks) {
    if (isObj(b) && b.type === "figure") {
      figures++;
      if (!UUID.test(String(b.figure_id ?? ""))) errors.push(`איור "${String(b.caption ?? "")}": figure_id חייב להיות מזהה (uuid) של שורה ב-study.figures`);
      if (!str(b.caption)) errors.push(`איור ${figures}: חסר כיתוב (caption)`);
    }
  }
  for (const sec of Array.isArray(sheetPart.sections) ? sheetPart.sections : []) {
    for (const b of isObj(sec) && Array.isArray(sec.blocks) ? sec.blocks : []) {
      if (!isObj(b) || b.type !== "widget") continue;
      widgets++;
      const problem = !str(b.title) ? "חסרה כותרת" : widgetProblem(b.html);
      if (problem) errors.push(`רכיב אינטראקטיבי "${String(b.title ?? "")}": ${problem}`);
    }
  }

  const questions = Array.isArray(pkg.questions) ? pkg.questions : [];
  let mcq = 0;
  let open = 0;
  questions.forEach((q, i) => {
    const n = i + 1;
    if (!isObj(q) || !str(q.question_md)) {
      errors.push(`שאלה ${n}: חסר question_md`);
      return;
    }
    if (q.difficulty !== undefined && (!Number.isInteger(q.difficulty) || (q.difficulty as number) < 1 || (q.difficulty as number) > 4))
      errors.push(`שאלה ${n}: difficulty חייב להיות 1 עד 4`);
    if (q.difficulty === 4 && q.kind !== "mcq" && q.kind !== "match") errors.push(`שאלה ${n}: רמה 4 (רק לקפיצה) רק לשאלה אמריקאית או התאמה`);
    if (q.calc !== undefined && typeof q.calc !== "boolean") errors.push(`שאלה ${n}: calc חייב להיות true או false`);
    if (q.hint_md !== undefined && q.hint_md !== null && typeof q.hint_md !== "string") errors.push(`שאלה ${n}: hint_md חייב להיות טקסט`);
    if (q.visual !== undefined && q.visual !== null && !(isObj(q.visual) && (str(q.visual.figure_id) !== str(q.visual.widget)))) errors.push(`שאלה ${n}: visual חייב להיות {"figure_id": "..."} או {"widget": "כותרת הרכיב"}`);
    if (q.calc === true && q.kind === "open") errors.push(`שאלה ${n}: calc (שאלת חישוב) רק לשאלה שהאפליקציה בודקת, לא לשאלה פתוחה`);
    if (q.kind === "mcq") {
      mcq++;
      if (!Array.isArray(q.options) || q.options.length !== 4) errors.push(`שאלה ${n}: לשאלה אמריקאית צריכות להיות בדיוק 4 תשובות`);
      if (!Number.isInteger(q.correct_index) || (q.correct_index as number) < 0 || (q.correct_index as number) > 3)
        errors.push(`שאלה ${n}: correct_index חייב להיות 0 עד 3`);
      if (!str(q.explanation_md)) warnings.push(`שאלה ${n}: אין הסבר`);
    } else if (q.kind === "tf") {
      mcq++;
      if (!Array.isArray(q.options) || q.options.length !== 2 || !q.options.every(str)) errors.push(`שאלה ${n}: לשאלת נכון/לא נכון צריכות להיות בדיוק 2 תשובות`);
      if (q.correct_index !== 0 && q.correct_index !== 1) errors.push(`שאלה ${n}: בשאלת נכון/לא נכון correct_index חייב להיות 0 או 1`);
      if (!str(q.explanation_md)) warnings.push(`שאלה ${n}: אין הסבר`);
    } else if (q.kind === "match") {
      mcq++;
      const pairs = Array.isArray(q.pairs) ? q.pairs : null;
      if (!pairs || pairs.length < 3 || pairs.length > 5) errors.push(`שאלה ${n}: לשאלת התאמה צריכים להיות 3 עד 5 זוגות (pairs)`);
      else {
        if (!pairs.every((p) => isObj(p) && str(p.item) && str(p.target))) errors.push(`שאלה ${n}: כל זוג צריך item ו-target`);
        else {
          const items = pairs.map((p) => String((p as Record<string, unknown>).item).trim());
          if (new Set(items).size !== items.length) errors.push(`שאלה ${n}: יש פריט שמופיע פעמיים בשאלת ההתאמה`);
          if (new Set(pairs.map((p) => String((p as Record<string, unknown>).target).trim())).size < 2) errors.push(`שאלה ${n}: בשאלת התאמה צריכים להיות לפחות 2 יעדים שונים`);
        }
      }
      if (!str(q.explanation_md)) warnings.push(`שאלה ${n}: אין הסבר`);
    } else if (q.kind === "order") {
      mcq++;
      const err = orderProblem(q.options, q.orders);
      if (err) errors.push(`שאלה ${n}: ${err}`);
      if (!str(q.explanation_md)) warnings.push(`שאלה ${n}: אין הסבר`);
    } else if (q.kind === "open") {
      open++;
      if (!str(q.answer_md)) errors.push(`שאלה ${n}: לשאלה פתוחה חסר answer_md`);
    } else errors.push(`שאלה ${n}: kind חייב להיות mcq, tf, match, order או open`);
  });
  if (questions.length === 0) warnings.push("אין שאלות בחבילה");
  else if (mcq / questions.length < 0.6) warnings.push("פחות מ-60% מהשאלות אמריקאיות (הכללים מבקשים כ-80%)");

  if (DASHES.test(JSON.stringify(pkg))) warnings.push("יש בחבילה מקפים ארוכים (– או —); הכללים מבקשים רק -");

  if (errors.length) return { ok: false, errors };
  const c = course as Record<string, unknown>;
  const s = session as Record<string, unknown>;
  return {
    ok: true,
    pkg,
    warnings,
    summary: {
      course: String(c.name_he),
      session: `${s.kind === "lecture" ? "הרצאה" : "תרגול"} ${String(s.number)}: ${String(s.title)}`,
      madeBy: String(pkg.made_by),
      concepts: concepts.length,
      questions: questions.length,
      mcq,
      open,
      sheet: sheet!,
      sections,
      widgets,
      figures,
      rulesVersion: Number(pkg.rules_version),
    },
  };
}

/**
 * Checks an order question: `options` = the bank (3 to 10 cards, wrong ones allowed), `orders` = 1 to 6
 * accepted orders, each 2 to 8 distinct indices into the bank, all of the same length. Null when fine.
 */
export function orderProblem(options: unknown, orders: unknown): string | null {
  if (!Array.isArray(options) || options.length < 3 || options.length > 10 || !options.every(str)) return "לשאלת סידור צריכים להיות 3 עד 10 כרטיסים (options)";
  if (new Set(options.map((o) => String(o).trim())).size !== options.length) return "יש כרטיס שמופיע פעמיים בשאלת הסידור";
  if (!Array.isArray(orders) || orders.length < 1 || orders.length > 6) return "לשאלת סידור צריכים להיות 1 עד 6 סדרים נכונים (orders)";
  const len = Array.isArray(orders[0]) ? orders[0].length : 0;
  for (const o of orders) {
    if (!Array.isArray(o) || o.length !== len || len < 2 || len > 8) return "כל סדר נכון צריך 2 עד 8 שלבים, וכל הסדרים באותו אורך";
    if (!o.every((x) => Number.isInteger(x) && x >= 0 && x < options.length) || new Set(o).size !== o.length) return "כל סדר נכון הוא מספרי כרטיסים שונים מתוך options";
  }
  return null;
}
