// rehype plugin: keep an inline formula together with the characters touching it.
// An inline formula is an inline-block, so the browser may break the line right before ")" or "." that
// follows it, or after a prefix like "ל-" before it. In Hebrew text that leaves a lone ".(" at the start
// of a line. We wrap [touching text before] + formula + [touching text after] in a nowrap span.
// "Touching" means no whitespace between them. Display formulas are left alone.

type Node = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: { className?: unknown };
  children?: Node[];
};

function classes(n: Node): string[] {
  const c = n.properties?.className;
  return Array.isArray(c) ? c.map(String) : typeof c === "string" ? c.split(/\s+/) : [];
}

const isInlineMath = (n: Node) => n.type === "element" && classes(n).includes("katex");
const isDisplay = (n: Node) => n.type === "element" && classes(n).includes("katex-display");

/** Split the text touching the formula off a text node: the end of `before`, the start of `after`. */
export function touching(text: string, side: "end" | "start"): [rest: string, glued: string] {
  const m = side === "end" ? /\S+$/.exec(text) : /^\S+/.exec(text);
  if (!m) return [text, ""];
  return side === "end" ? [text.slice(0, m.index), m[0]] : [text.slice(m[0].length), m[0]];
}

function glue(parent: Node) {
  const kids = parent.children;
  if (!kids) return;
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i];
    if (isDisplay(k)) continue;
    if (!isInlineMath(k)) {
      glue(k);
      continue;
    }
    const wrap: Node[] = [];
    const prev = kids[i - 1];
    if (prev?.type === "text" && prev.value) {
      const [rest, g] = touching(prev.value, "end");
      if (g) {
        prev.value = rest;
        wrap.push({ type: "text", value: g });
      }
    }
    wrap.push(k);
    const next = kids[i + 1];
    if (next?.type === "text" && next.value) {
      const [rest, g] = touching(next.value, "start");
      if (g) {
        next.value = rest;
        wrap.push({ type: "text", value: g });
      }
    }
    if (wrap.length === 1) continue;
    kids[i] = { type: "element", tagName: "span", properties: { className: ["math-glue"] }, children: wrap };
  }
}

export function rehypeMathGlue() {
  return (tree: Node) => glue(tree);
}
