"use client";

// Display settings for this device: colour theme, animations, and the default PDF version.
import { useSyncExternalStore } from "react";
import { DEFAULT_PREFS, readPrefs, savePrefs, subscribePrefs, type Prefs } from "@/lib/prefs";

let cached: { key: string; value: Prefs } | null = null;
function snapshot(): Prefs {
  const p = readPrefs();
  const key = JSON.stringify(p);
  if (cached?.key !== key) cached = { key, value: p };
  return cached.value;
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-xl bg-accent-soft p-1" role="radiogroup">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={`flex-1 rounded-lg py-2 text-[15px] font-semibold transition ${value === o.v ? "bg-card text-accent shadow-sm" : "text-muted"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function DisplaySettings({ sounds = false }: { sounds?: boolean }) {
  const prefs = useSyncExternalStore(subscribePrefs, snapshot, () => DEFAULT_PREFS);
  const set = (patch: Partial<Prefs>) => savePrefs({ ...prefs, ...patch });

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1.5 font-semibold">מראה</div>
        <Segmented
          value={prefs.theme}
          onChange={(theme) => set({ theme })}
          options={[
            { v: "system", label: "לפי הטלפון" },
            { v: "light", label: "בהיר" },
            { v: "dark", label: "כהה" },
          ]}
        />
      </div>
      <div>
        <div className="mb-1.5 font-semibold">אנימציות</div>
        <Segmented
          value={prefs.motion}
          onChange={(motion) => set({ motion })}
          options={[
            { v: "on", label: "פועלות" },
            { v: "off", label: "כבויות" },
          ]}
        />
      </div>
      {sounds && (
        <div>
          <div className="mb-1.5 font-semibold">צלילים</div>
          <Segmented
            value={prefs.sound}
            onChange={(sound) => set({ sound })}
            options={[
              { v: "on", label: "פועלים" },
              { v: "off", label: "כבויים" },
            ]}
          />
          <p className="mt-1.5 text-[13.5px] text-muted">צלילים קטנים בתחילת שלב, בתשובה נכונה או לא נכונה ובסיום, ושעון מעורר כשהסטריק בסכנה.</p>
        </div>
      )}
      <div>
        <div className="mb-1.5 font-semibold">PDF כברירת מחדל</div>
        <Segmented
          value={prefs.pdf}
          onChange={(pdf) => set({ pdf })}
          options={[
            { v: "color", label: "צבעוני" },
            { v: "bw", label: "שחור-לבן להדפסה" },
          ]}
        />
        <p className="mt-1.5 text-[13.5px] text-muted">במסך ה-PDF אפשר תמיד לעבור בין השניים.</p>
      </div>
    </div>
  );
}
