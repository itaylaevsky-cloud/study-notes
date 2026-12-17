// Basic filter for league nicknames: refuses common Hebrew and English swear words and slurs,
// also when written with spaces, digits for letters (sh1t), repeated letters or Hebrew final forms.
// Not perfect on purpose: staff can still replace a nickname from the staff screen.

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };
const FINAL: Record<string, string> = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

/** Lower case, digits as letters, Hebrew final letters as regular ones, repeated letters once. */
export function normalizeForFilter(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[013457@$!]/g, (c) => LEET[c] ?? c)
    .replace(/[ךםןףץ]/g, (c) => FINAL[c] ?? c)
    .replace(/(.)\1+/g, "$1");
}

// Found anywhere in the name, even without spaces between the words.
const ANYWHERE = [
  "fuck", "fuk", "shit", "bitch", "cunt", "pussy", "whore", "slut", "nigger", "niga", "faget", "fagot", "retard", "rapist", "porn", "asshole", "motherf", "dildo", "penis", "vagina", "hitler", "nazi",
  "זונה", "שרמוטה", "שרמוטא", "מזדיינ", "לזיינ", "זיונ", "מניאק", "קוקסינל", "כושי", "נאצי", "היטלר", "מפגר", "כוסאמכ", "כוסאמק", "כסאמכ", "אחושרמוט", "בנזונה", "יבנזונה", "חתיכתחרא", "פורנו", "סקס",
];
// Only as a whole word (they are parts of innocent words too).
const WHOLE = ["ass", "fag", "dick", "cock", "sex", "rape", "כוס", "זינ", "חרא", "זבל", "ערס", "הומו", "לסבית", "תחת", "מזדינ", "סטוצ"];

/** True when the nickname looks rude or offensive. */
export function isRudeNickname(nickname: string): boolean {
  const words = nickname.split(/[\s_.\-]+/).map(normalizeForFilter).filter(Boolean);
  const joined = normalizeForFilter(words.join(""));
  if (ANYWHERE.some((w) => joined.includes(normalizeForFilter(w)))) return true;
  const whole = new Set(WHOLE.map(normalizeForFilter));
  // Spelled out letter by letter ("a s s"): judge the joined word too.
  const spelled = words.length > 1 && words.every((w) => w.length === 1);
  return words.some((w) => whole.has(w)) || (spelled && whole.has(joined));
}
