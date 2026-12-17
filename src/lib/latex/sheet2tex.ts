// A cheat sheet as one self-contained .tex file in Itay's house style (compile with LuaLaTeX).
// Front matter in his fixed order: title, contents, legend, glossary, refresher, then the sections.
import { PREAMBLE } from "./preamble";
import { inline2tex, isLong, md2tex } from "./md2tex";
import { boxTitle, type BoxType, type Sheet, type SheetBlock } from "../types";

const ENV: Record<BoxType, string> = {
  concept: "conceptbox",
  intuition: "explainbox",
  important: "warnbox",
  formula: "formulabox",
  example: "examplebox",
  proof: "proofbox",
};

export type TexOptions = {
  courseName: string;
  bw?: boolean;
  english?: boolean;
  /** File name (next to the .tex) of each figure that was downloaded; figures without one get a note. */
  figureFile?: (id: string) => string | undefined;
};

function blockTex(b: SheetBlock, o: TexOptions): string {
  if (b.type === "prose") return md2tex(b.md);
  if (b.type === "figure") {
    const file = o.figureFile?.(b.figure_id);
    if (!file) return md2tex(`*איור: ${b.caption}*`);
    return [
      `\\begin{sumfigure}{${inline2tex(b.caption)}}`,
      `  \\includegraphics[width=0.85\\linewidth, height=0.42\\textheight, keepaspectratio]{${file}}`,
      "\\end{sumfigure}",
    ].join("\n");
  }
  if (b.type === "widget") {
    const note = `${b.hint ? b.hint + " " : ""}רכיב אינטראקטיבי: פתחו את דף הסיכום באפליקציה כדי לנסות אותו.`;
    return [`\\begin{explainbox}{${inline2tex(b.title)}}`, `  ${inline2tex(note)}`, "\\end{explainbox}"].join("\n");
  }
  const env = ENV[b.box_type] ?? "conceptbox";
  const opt = isLong(b.md) ? "[breakable]" : "";
  return [`\\begin{${env}}${opt}{${inline2tex(boxTitle(b.box_type, b.title))}}`, indent(md2tex(b.md)), `\\end{${env}}`].join("\n");
}

function indent(s: string): string {
  // Never indent verbatim lines: the spaces would show in the code.
  let inVerb = false;
  return s
    .split("\n")
    .map((l) => {
      if (l.startsWith("\\begin{verbatim}")) {
        inVerb = true;
        return "  " + l;
      }
      if (l.startsWith("\\end{verbatim}")) {
        inVerb = false;
        return l;
      }
      return inVerb || l === "" ? l : "  " + l;
    })
    .join("\n");
}

export function sheet2tex(sheet: Sheet, o: TexOptions): string {
  const pre = PREAMBLE.replace("\\newif\\ifhebrew   \\hebrewtrue", `\\newif\\ifhebrew   \\hebrew${o.english ? "false" : "true"}`).replace(
    "\\newif\\ifprintbw  \\printbwfalse",
    `\\newif\\ifprintbw  \\printbw${o.bw ? "true" : "false"}`,
  );
  const out: string[] = [pre.trimEnd(), "", "\\begin{document}", "", `\\summarytitle{${inline2tex(sheet.title)}}{${inline2tex(o.courseName)}}`, "", "\\tableofcontents", "\\vspace{0.3cm}", "\\legend", ""];

  if (sheet.glossary?.length) {
    out.push("\\begin{termlist}");
    for (const g of sheet.glossary) out.push(`  \\term{${inline2tex(g.he)}}{${inline2tex(g.en ?? g.he)}}{${inline2tex(g.def)}}`);
    out.push("\\end{termlist}", "");
  }
  if (sheet.refresher?.length) {
    out.push("% ---------- תזכורת: יסודות ----------", "\\section{תזכורת: יסודות}", "");
    for (const b of sheet.refresher) out.push(blockTex(b, o), "");
  }
  sheet.sections.forEach((s, i) => {
    out.push(`% ---------- ${i + 1}. ${s.title_he.replace(/\n/g, " ")} ----------`, `\\section{${inline2tex(s.title_he)}}`, "");
    for (const b of s.blocks) out.push(blockTex(b, o), "");
  });
  out.push("\\end{document}", "");
  return out.join("\n");
}
