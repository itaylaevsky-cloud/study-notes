// Markdown as the AI writes it: tables, code blocks (always left-to-right), and LaTeX math.
// Math needs $$...$$ even inline: a single $ is common in SystemVerilog ($display, $strobe) and must
// stay plain text. A paragraph made only of formulas is shown as display math (remarkMathBlocks).
import { memo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { remarkMathBlocks, tablePipes } from "@/lib/mathBlocks";
import { rehypeMathGlue } from "@/lib/mathGlue";

const MATH = [remarkMath, { singleDollarTextMath: false }] as [typeof remarkMath, { singleDollarTextMath: boolean }];

// memo: the same text is not worked out again when the screen around it changes.
export const Md = memo(function Md({ children, className = "", dir }: { children: string; className?: string; dir?: "rtl" | "ltr" | "auto" }) {
  return (
    <div className={`md ${className}`} dir={dir}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, MATH, remarkMathBlocks]}
        rehypePlugins={[rehypeKatex, rehypeMathGlue]}
        components={{
          table: ({ children }) => (
            <div className="table-wrap">
              <table>{children}</table>
            </div>
          ),
          pre: ({ children }) => <pre dir="ltr">{children}</pre>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {tablePipes(children)}
      </ReactMarkdown>
    </div>
  );
});

/** One line of text with math and bold, for titles and captions: no paragraphs, no blocks. */
export const MdInline = memo(function MdInline({ children, className = "" }: { children: string; className?: string }) {
  if (!children.includes("$$") && !children.includes("*") && !children.includes("`")) return <span className={className}>{children}</span>;
  return (
    <span className={`md-inline ${className}`}>
      <ReactMarkdown
        remarkPlugins={[MATH]}
        rehypePlugins={[rehypeKatex, rehypeMathGlue]}
        components={{ p: ({ children }) => <>{children}</> }}
      >
        {children}
      </ReactMarkdown>
    </span>
  );
});
