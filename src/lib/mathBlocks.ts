// remark plugin: a paragraph that holds only math ("$$a$$, $$b$$.") is a formula line, not a sentence,
// so each formula in it is rendered as a display block. Punctuation between them moves inside the
// formula. Mixed sentences keep their inline math.
type Node = {
  type: string;
  value?: string;
  children?: Node[];
  data?: { hProperties?: { className?: string[] }; hChildren?: { type: string; value: string }[] };
};

const PUNCT = /^[\s,.;:]*$/;

function isMathOnly(p: Node): boolean {
  const kids = p.children ?? [];
  return kids.some((k) => k.type === "inlineMath") && kids.every((k) => k.type === "inlineMath" || (k.type === "text" && PUNCT.test(k.value ?? "")));
}

/** Split "a, \\qquad b, \\qquad c" at top level (not inside braces) so each part gets its own line. */
export function splitQquad(tex: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < tex.length; i++) {
    const ch = tex[i];
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
    else if (depth === 0 && tex.startsWith("\\qquad", i) && !/[a-zA-Z]/.test(tex[i + 6] ?? "")) {
      parts.push(tex.slice(start, i));
      start = i + 6;
    }
  }
  parts.push(tex.slice(start));
  // A bare "and" between two formulas (\text{ו-}) would get a line of its own; the stacked lines say it already.
  return parts.map((p) => p.trim().replace(/^,\s*/, "")).filter((p) => p && !/^\\text\{\s*ו-?\s*\}$/.test(p));
}

/**
 * "|" inside a formula in a table row ("| $$|x|$$ | ... |") would end the cell in the middle of the
 * formula, because tables are split before math is read. Write it as \vert there. "\|" (a norm) is safe.
 */
export function tablePipes(md: string): string {
  if (!md.includes("|") || !md.includes("$$")) return md;
  return md
    .split("\n")
    .map((line) => (/^\s*\|/.test(line) ? line.replace(/\$\$[^$]*\$\$/g, (m) => m.replace(/(?<!\\)\|/g, "\\vert ")) : line))
    .join("\n");
}

function walk(node: Node) {
  for (const child of node.children ?? []) {
    if (child.type === "paragraph" && isMathOnly(child)) {
      const out: Node[] = [];
      for (const k of child.children ?? []) {
        if (k.type === "inlineMath") {
          for (const part of splitQquad(k.value ?? "")) {
            out.push({
              ...k,
              value: part,
              data: {
                ...(k.data ?? {}),
                hProperties: { ...(k.data?.hProperties ?? {}), className: ["language-math", "math-display"] },
                hChildren: [{ type: "text", value: part }],
              },
            });
          }
        } else {
          const p = (k.value ?? "").trim();
          const last = out[out.length - 1];
          if (p && last) last.value = `${last.value}\\,${p}`;
        }
      }
      child.children = out;
    } else {
      walk(child);
    }
  }
}

export function remarkMathBlocks() {
  return (tree: Node) => walk(tree);
}
