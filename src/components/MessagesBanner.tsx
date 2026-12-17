"use client";

// Student app: unread messages from staff, as cards at the top of the map. Opening or closing a card
// marks it read.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { StudentMessage } from "@/lib/server/messages";
import { Fourier } from "./Fourier";

export function MessagesBanner() {
  const [msgs, setMsgs] = useState<StudentMessage[]>([]);
  const router = useRouter();
  useEffect(() => {
    let live = true;
    fetch("/api/messages", { cache: "no-store" })
      .then((r) => r.json())
      .then((a) => live && Array.isArray(a.messages) && setMsgs(a.messages))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  function done(m: StudentMessage, open: boolean) {
    setMsgs((all) => all.filter((x) => x.id !== m.id));
    void fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: m.id }) }).catch(() => {});
    if (open && m.url) router.push(m.url);
  }

  if (!msgs.length) return null;
  return (
    <div className="mt-3 space-y-2">
      {msgs.map((m) => (
        <div key={m.id} className={`msg-card rise rounded-2xl p-4 ${m.personal ? "personal" : ""} ${m.kind === "winners" ? "winners" : ""}`} role="status">
          <div className="flex items-start gap-3">
            {m.kind === "winners" ? (
              <Fourier mood="cheer" gold size={58} className="shrink-0" />
            ) : (
              <span className="text-2xl" aria-hidden>
                {m.personal ? "✉️" : "📣"}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-semibold opacity-80">
                {m.kind === "winners" ? (
                  "ליגות · סיכום השבוע"
                ) : (
                  <>
                    {m.personal ? "הודעה אישית מאת " : "הודעה מאת "}
                    <bdi>{m.sender_name}</bdi>
                  </>
                )}
              </div>
              <div className="text-[16.5px] font-bold leading-snug">{m.title}</div>
              {m.body && <p className="mt-1 text-[14.5px] leading-relaxed whitespace-pre-wrap">{m.body}</p>}
              <div className="mt-2.5 flex gap-2">
                {m.url && (
                  <button type="button" className="msg-btn primary" onClick={() => done(m, true)}>
                    פתיחה
                  </button>
                )}
                <button type="button" className="msg-btn" onClick={() => done(m, false)}>
                  {m.url ? "אחר כך" : "הבנתי"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
