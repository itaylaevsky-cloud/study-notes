// The topic a question belongs to, in the topic's own colour (the same one as on the topics screen).
import { MdInline } from "./Md";
import type { Topic } from "@/lib/topics";

export function TopicTag({ topic }: { topic: Topic }) {
  return (
    <span className="inline-flex max-w-full items-center gap-2 rounded-2xl px-3 py-1 text-[13.5px] font-medium" style={{ background: `color-mix(in srgb, ${topic.color} 16%, var(--card))` }}>
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: topic.color }} aria-hidden />
      <span className="min-w-0">
        <span className="sr-only">נושא: </span>
        <MdInline>{topic.title}</MdInline>
      </span>
    </span>
  );
}
