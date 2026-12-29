import { test } from "node:test";
import assert from "node:assert/strict";
import { esc, inline2tex, isLong, md2tex } from "../src/lib/latex/md2tex";
import { sheet2tex } from "../src/lib/latex/sheet2tex";
import type { Sheet } from "../src/lib/types";

test("special characters are escaped", () => {
  assert.equal(esc("100% & $x_1 #2 {a} ~ ^ \\"), "100\\% \\& \\$x\\_1 \\#2 \\{a\\} \\textasciitilde{} \\textasciicircum{} \\textbackslash{}");
});

test("inline code stays left-to-right typewriter, and single $ is plain text", () => {
  assert.equal(inline2tex("`$display` מדפיס"), "\\en{\\texttt{\\$display}} מדפיס");
  assert.equal(inline2tex("$strobe ו-$monitor"), "\\en{\\$strobe} ו-\\en{\\$monitor}");
  assert.equal(inline2tex("עולה $5 בלבד"), "עולה \\$5 בלבד");
});

test("$$ math becomes LaTeX math", () => {
  assert.equal(inline2tex("ערך $$x^2$$ כאן"), "ערך $x^2$ כאן");
  assert.match(md2tex("$$\nE = mc^2\n$$"), /\\\[\nE = mc\^2\n\\\]/);
});

test("the indicator symbol \\mathbb{1} becomes a bold 1 (the PDF font has no blackboard digits)", () => {
  assert.equal(inline2tex("$$\\mathbb{1}_{[-1,1]}$$"), "$\\mathbf{1}_{[-1,1]}$");
  assert.match(md2tex("$$\nf=\\mathbb{1}\n$$"), /f=\\mathbf\{1\}/);
  assert.equal(inline2tex("$$\\mathbb{R}$$"), "$\\mathbb{R}$");
});

test("code blocks are verbatim inside an English environment", () => {
  const t = md2tex("```systemverilog\nalways_ff @(posedge clk) q <= d;\n```");
  assert.match(t, /\\begin\{otherlanguage\}\{english\}\n\\begin\{verbatim\}\nalways_ff @\(posedge clk\) q <= d;\n\\end\{verbatim\}/);
});

test("tables become booktabs tabularx with a bold header, pipes inside code kept", () => {
  const t = md2tex("| תחביר | משמעות |\n|---|---|\n| `a \\|=> b` | במחזור הבא |");
  assert.match(t, /\\begin\{tabularx\}\{\\linewidth\}\{XX\}/);
  assert.match(t, /\\textbf\{תחביר\} & \\textbf\{משמעות\} \\\\ \\midrule/);
  assert.match(t, /\\texttt\{a \|=> b\}/);
});

test("lists and bold", () => {
  const t = md2tex("1. **צעד**: הסבר\n2. שני");
  assert.match(t, /\\begin\{enumerate\}\n {2}\\item \\textbf\{צעד\}: הסבר\n {2}\\item שני\n\\end\{enumerate\}/);
});

test("long boxes may split across pages", () => {
  assert.equal(isLong("short"), false);
  assert.equal(isLong("x".repeat(1500)), true);
});

test("a sheet becomes a full document with the owner's footer and the chosen switches", () => {
  const sheet: Sheet = {
    title: "דף סיכום: תכן",
    glossary: [{ he: "מבחן (Testbench)", en: "Testbench", def: "קוד שבודק" }],
    sections: [
      {
        topic: "x",
        title_he: "תור האירועים",
        blocks: [
          { type: "prose", md: "פתיחה" },
          { type: "box", box_type: "intuition", title: "למה יש סדר", md: "כי כך" },
          { type: "box", box_type: "important", title: "זהירות", md: "מירוץ" },
        ],
      },
    ],
  };
  const tex = sheet2tex(sheet, { courseName: "תכן", bw: true });
  assert.match(tex, /\\printbwtrue/);
  assert.match(tex, /\\hebrewtrue/);
  assert.match(tex, /\\SummaryAuthorHe\}\{איתי לאבסקי\}/);
  assert.doesNotMatch(tex, /ירדן/);
  assert.match(tex, /\\term\{מבחן \(Testbench\)\}\{Testbench\}\{קוד שבודק\}/);
  assert.match(tex, /\\section\{תור האירועים\}/);
  assert.match(tex, /\\begin\{explainbox\}\{למה יש סדר\}/);
  assert.match(tex, /\\begin\{warnbox\}\{זהירות\}/);
  const body = tex.slice(tex.indexOf("\\begin{document}"));
  assert.ok(body.indexOf("\\tableofcontents") < body.indexOf("\\legend") && body.indexOf("\\legend") < body.indexOf("\\begin{termlist}"));
  assert.ok(tex.trimEnd().endsWith("\\end{document}"));
});

test("a figure becomes sumfigure + includegraphics when its file exists, a note otherwise", () => {
  const sheet: Sheet = {
    title: "t",
    sections: [{ topic: "x", title_he: "ס", blocks: [
      { type: "figure", figure_id: "a", caption: "מעגל" },
      { type: "figure", figure_id: "b", caption: "חסר" },
    ] }],
  };
  const tex = sheet2tex(sheet, { courseName: "c", figureFile: (id) => (id === "a" ? "fig-a.png" : undefined) });
  assert.match(tex, /\\begin\{sumfigure\}\{מעגל\}\n  \\includegraphics\[[^\]]*\]\{fig-a\.png\}\n\\end\{sumfigure\}/);
  assert.doesNotMatch(tex, /fig-b/);
  assert.match(tex, /חסר/);
});
