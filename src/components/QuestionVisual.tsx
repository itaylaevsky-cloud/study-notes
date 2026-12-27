"use client";

// The visual of a question (a drawing or an interactive block from the course's sheet), closed until
// asked for. Shown only after the question was answered, so it never gives the answer away.
import { useState } from "react";
import { FigureView } from "./FigureView";
import { WidgetFrame } from "./WidgetFrame";
import type { VisualBlock } from "@/lib/topics";

export function QuestionVisual({ block }: { block: VisualBlock }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button
        type="button"
        aria-expanded={open}
        className="min-h-11 rounded-full px-4 text-[14.5px] font-medium transition active:scale-[0.98]"
        style={{ background: "color-mix(in srgb, var(--c-widget) 14%, var(--card))", color: "color-mix(in srgb, var(--c-widget) 70%, var(--foreground))" }}
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden>{block.type === "widget" ? "▶ " : "🖼 "}</span>
        {open ? "סגירת ההמחשה" : block.type === "widget" ? "המחשה: לגעת ולנסות" : "המחשה: לראות באיור"}
      </button>
      {open && (
        <div className="rise mt-3">
          {block.type === "widget" ? <WidgetFrame title={block.title} html={block.html} hint={block.hint} /> : <FigureView id={block.figure_id} caption={block.caption} />}
        </div>
      )}
    </div>
  );
}
