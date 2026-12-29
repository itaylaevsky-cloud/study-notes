// Markdown (as the AI writes it) to LaTeX for Itay's preamble. Plain module, tested in tests/latex.test.ts.
// Parsed with the same plugins the app uses to show it (GFM tables, $$math$$), then walked node by node.
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { tablePipes } from "../mathBlocks";
import type { Root, RootContent, PhrasingContent, Table, List } from "mdast";

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkMath, { singleDollarTextMath: false });

/** Escape text for LaTeX (outside math). */
export function esc(s: string): string {
  return s.replace(/[\\{}$&#^_%~]/g, (c) => {
    switch (c) {
      case "\\":
        return "\\textbackslash{}";
      case "^":
        return "\\textasciicircum{}";
      case "~":
        return "\\textasciitilde{}";
      default:
        return "\\" + c;
    }
  });
}

/** Inline code: typewriter, left-to-right inside Hebrew. */
function code(s: string): string {
  return `\\en{\\texttt{${esc(s)}}}`;
}

function phrasing(nodes: PhrasingContent[]): string {
  return nodes.map(inline).join("");
}

/** Characters the Hebrew font does not have: written as math, or the PDF shows nothing there. */
function symbols(s: string): string {
  return s.replace(/[₀-₉]/g, (c) => `$_{${c.charCodeAt(0) - 0x2080}}$`).replace(/▶\uFE0E?/g, "$\\triangleright$");
}

/** Plain text. A word that starts with $ ($strobe) is wrapped as English, or in a Hebrew line the $
 *  lands on the wrong side of the word. */
function text(s: string): string {
  return s
    .split(/(\$[A-Za-z_][\w$]*)/)
    .map((part, i) => (i % 2 ? `\\en{${esc(part)}}` : symbols(esc(part))))
    .join("");
}

/** Itay writes the indicator function as \chi. The AMS blackboard font also has no digits, so \mathbb{1} would print a wrong symbol. */
function mathTex(s: string): string {
  return s.replace(/\\mathbb\s*(?:\{\s*1\s*\}|1)/g, "{\\chi}");
}

function inline(n: PhrasingContent): string {
  switch (n.type) {
    case "text":
      return text(n.value);
    case "strong":
      return `\\textbf{${phrasing(n.children)}}`;
    case "emphasis":
      return `\\emph{${phrasing(n.children)}}`;
    case "delete":
      return phrasing(n.children);
    case "inlineCode":
      return code(n.value);
    case "inlineMath":
      return `$${mathTex(n.value)}$`;
    case "link":
      return phrasing(n.children);
    case "break":
      return "\\\\\n";
    case "html":
      return esc(n.value);
    default:
      return "children" in n ? phrasing((n as { children: PhrasingContent[] }).children) : "";
  }
}

function list(n: List): string {
  const env = n.ordered ? "enumerate" : "itemize";
  const items = n.children.map((li) => `  \\item ${blocks(li.children).trim()}`).join("\n");
  return `\\begin{${env}}\n${items}\n\\end{${env}}`;
}

function table(n: Table): string {
  const cols = Math.max(...n.children.map((r) => r.children.length));
  const rows = n.children.map((r, i) => {
    const cells = r.children.map((c) => {
      const t = phrasing(c.children).trim();
      return i === 0 ? `\\textbf{${t}}` : t;
    });
    while (cells.length < cols) cells.push("");
    return cells.join(" & ") + " \\\\" + (i === 0 ? " \\midrule" : "");
  });
  return [
    "\\begin{center}",
    "\\renewcommand{\\arraystretch}{1.3}",
    `\\begin{tabularx}{\\linewidth}{${"X".repeat(cols)}}`,
    "\\toprule",
    ...rows,
    "\\bottomrule",
    "\\end{tabularx}",
    "\\end{center}",
  ].join("\n");
}

function block(n: RootContent): string {
  switch (n.type) {
    case "paragraph":
      return phrasing(n.children);
    case "heading":
      return `\\textbf{${phrasing(n.children)}}`;
    case "list":
      return list(n);
    case "table":
      return table(n);
    case "code":
      // Verbatim keeps the code exactly; the english environment keeps it left-to-right.
      return ["\\begin{otherlanguage}{english}", "\\begin{verbatim}", n.value.replace(/\t/g, "  "), "\\end{verbatim}", "\\end{otherlanguage}"].join("\n");
    case "math":
      return `\\[\n${mathTex(n.value)}\n\\]`;
    case "blockquote":
      return blocks(n.children);
    case "thematicBreak":
      return "";
    case "html":
      return esc(n.value);
    default:
      return "children" in n ? blocks((n as { children: RootContent[] }).children) : "";
  }
}

function blocks(nodes: RootContent[]): string {
  return nodes
    .map(block)
    .filter((s) => s.trim() !== "")
    .join("\n\n");
}

/** A whole markdown text as LaTeX body. */
export function md2tex(md: string): string {
  const tree = parser.parse(tablePipes(md)) as Root;
  return blocks(tree.children);
}

/** A single line (a title, a glossary entry) as LaTeX, without paragraph breaks. */
export function inline2tex(md: string): string {
  const tree = parser.parse(md) as Root;
  return tree.children
    .map((n) => (n.type === "paragraph" ? phrasing(n.children) : block(n)))
    .join(" ")
    .trim();
}

/** True for markdown long enough that its box must be allowed to split across pages. */
export function isLong(md: string): boolean {
  const codeLines = (md.match(/```[\s\S]*?```/g) ?? []).reduce((n, b) => n + b.split("\n").length, 0);
  return md.length > 1400 || codeLines > 18;
}
