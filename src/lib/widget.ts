// Interactive blocks run as their own little page inside a sandboxed iframe:
// - sandbox="allow-scripts" without allow-same-origin: the block can't read the app, its cookies or storage;
// - a Content-Security-Policy with no network at all (no fetch, no external scripts, fonts or images);
// - the frame reports its height so it never scrolls inside the page.
// The base styles give every block Itay's palette and the app's look, in light and dark mode.

export const WIDGET_MAX_BYTES = 40_000;

const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'";

const DARK = `--bg:#19202a;--fg:#e6eaf0;--muted:#9aa8b6;--line:#2a3442;--soft:#222b37;--accent:#8fb0dc;
--c-concept:#f0913a;--c-intuition:#4fb07c;--c-important:#e2625a;--c-formula:#6a9ee8;--c-example:#b07ad0;--c-proof:#9aa8b6;--good:#4fb07c;--bad:#e2625a;color-scheme:dark`;

const BASE_CSS = `
:root{--bg:#fff;--fg:#1c2430;--muted:#5d6d7e;--line:#dfe4ec;--soft:#f1f4f8;--accent:#1f3a5f;
--c-concept:#d9730d;--c-intuition:#2e8b57;--c-important:#c0392b;--c-formula:#1f5fbf;--c-example:#7d3c98;--c-proof:#5d6d7e;
--good:#2e8b57;--bad:#c0392b;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){${DARK}}}
:root[data-theme=dark]{${DARK}}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:transparent}
body{color:var(--fg);font:15px/1.55 "Noto Sans Hebrew","Noto Sans",system-ui,-apple-system,"Segoe UI",Arial,sans-serif;padding:2px;-webkit-tap-highlight-color:transparent}
button{font:inherit;color:inherit;background:var(--soft);border:1px solid var(--line);border-radius:10px;padding:8px 12px;cursor:pointer;touch-action:manipulation}
button:active{transform:scale(.97)}
button.on,button[aria-pressed=true]{background:var(--accent);color:var(--bg);border-color:var(--accent)}
input[type=range]{width:100%;accent-color:var(--accent)}
code,pre,.mono{font-family:var(--mono);direction:ltr;unicode-bidi:isolate}
pre{background:#1b2330;color:#e6ebf2;border-radius:8px;padding:10px 12px;overflow-x:auto;font-size:13px;margin:8px 0;text-align:left}
.card{background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.muted{color:var(--muted);font-size:13px}
.good{color:var(--good)} .bad{color:var(--bad)}
`;

// Tells the app how tall the block is, whenever that changes.
const SIZE_SCRIPT = `(function(){var last=0;function send(){var h=Math.ceil(document.documentElement.getBoundingClientRect().height);if(h!==last){last=h;parent.postMessage({studyWidgetHeight:h},"*")}}
new ResizeObserver(send).observe(document.documentElement);addEventListener("load",send);setTimeout(send,50);})();`;

/** The full HTML document for one block; theme follows the app's display setting when given. */
export function widgetDoc(html: string, theme?: "light" | "dark"): string {
  const t = theme ? ` data-theme="${theme}"` : "";
  return `<!doctype html><html lang="he" dir="rtl"${t}><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${BASE_CSS}</style></head><body>${html}<script>${SIZE_SCRIPT}</script></body></html>`;
}

/** Why a block's HTML can't be used, or null when it is fine. */
export function widgetProblem(html: unknown): string | null {
  if (typeof html !== "string" || !html.trim()) return "חסר html";
  if (new TextEncoder().encode(html).length > WIDGET_MAX_BYTES) return `גדול מדי (מעל ${WIDGET_MAX_BYTES / 1000}KB)`;
  if (/<\s*(iframe|object|embed|form)\b/i.test(html)) return "אסור iframe, object, embed או form";
  if (/<\s*(script|link|img)[^>]*\s(src|href)\s*=\s*["']?\s*(https?:)?\/\//i.test(html)) return "אסור לטעון קבצים מבחוץ";
  return null;
}
