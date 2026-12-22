"use client";

// Attaching up to MAX_PHOTOS photos (an answer to the weekly open question, or the question itself):
// one button opens the camera, one the gallery. Each photo is shrunk on the phone before it is kept.
import { useState } from "react";
import { btn } from "./ui";
import { MAX_PHOTOS, MAX_PHOTO_BYTES } from "@/lib/openQuestion";

export type Photo = { blob: Blob; url: string };

/** Shrinks a photo on the phone (longest side 1600px, JPEG) so it uploads fast and fits the limit. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file).catch(() => {
    throw new Error("לא הצלחנו לקרוא את התמונה. נסו תמונה אחרת או צילום מסך שלה.");
  });
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const c = canvas.getContext("2d")!;
  // JPEG has no transparency: a formula on a clear background would turn black on black.
  c.fillStyle = "#fff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const q of [0.82, 0.68, 0.5]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= MAX_PHOTO_BYTES) return blob;
  }
  throw new Error("התמונה גדולה מדי");
}

/** Adds the photos to a form as photo0, photo1, ... (read by readPhotos on the server). */
export function appendPhotos(form: FormData, photos: Photo[]): void {
  photos.forEach((ph, n) => form.set(`photo${n}`, ph.blob, `photo${n}.jpg`));
}

export function PhotoPicker({ photos, onChange }: { photos: Photo[]; onChange: (update: (old: Photo[]) => Photo[]) => void }) {
  const [error, setError] = useState<string | null>(null);

  async function add(input: HTMLInputElement) {
    const files = [...(input.files ?? [])];
    // Cleared so the same photo can be picked again after it was removed.
    input.value = "";
    if (!files.length) return;
    const room = MAX_PHOTOS - photos.length;
    setError(files.length > room ? `אפשר לצרף עד ${MAX_PHOTOS} תמונות, אז צירפנו רק את הראשונות.` : null);
    try {
      const added: Photo[] = [];
      for (const f of files.slice(0, room)) {
        const blob = await shrink(f);
        added.push({ blob, url: URL.createObjectURL(blob) });
      }
      onChange((old) => [...old, ...added].slice(0, MAX_PHOTOS));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="space-y-2">
      {photos.length > 0 && (
        <div className="flex flex-wrap gap-3 pt-2">
          {photos.map((ph, n) => (
            <span key={ph.url} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ph.url} alt={`תמונה ${n + 1}`} className="h-24 rounded-lg ring-1 ring-line" />
              <button
                type="button"
                className="absolute -top-2 -end-2 flex h-7 w-7 items-center justify-center rounded-full bg-card text-[13px] ring-1 ring-line"
                aria-label={`הסרת תמונה ${n + 1}`}
                onClick={() => {
                  URL.revokeObjectURL(ph.url);
                  onChange((old) => old.filter((o) => o !== ph));
                }}
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      )}
      {photos.length < MAX_PHOTOS ? (
        <div className="flex gap-2">
          <label className={`${btn.soft} flex-1 cursor-pointer !px-2 text-[14.5px]`}>
            📷 צילום
            <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void add(e.target)} />
          </label>
          <label className={`${btn.soft} flex-1 cursor-pointer !px-2 text-[14.5px]`}>
            🖼️ מהגלריה
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => void add(e.target)} />
          </label>
        </div>
      ) : null}
      <p className="text-[12.5px] text-muted">
        {photos.length}/{MAX_PHOTOS} תמונות
      </p>
      {error && (
        <p className="rounded-xl px-3 py-2 text-[14px]" style={{ background: "color-mix(in srgb, var(--c-important) 14%, transparent)" }} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** The photos of an open question, full width; a tap opens one in full size. */
export function QuestionPhotos({ id, count }: { id: number; count: number }) {
  if (!count) return null;
  return (
    <div className="mt-2 space-y-2">
      {Array.from({ length: count }, (_, n) => (
        <a key={n} href={`/api/open/question/${id}/${n}`} target="_blank" rel="noreferrer" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/open/question/${id}/${n}`} alt={`תמונה ${n + 1} של השאלה`} className="w-full rounded-lg bg-white ring-1 ring-line" />
        </a>
      ))}
    </div>
  );
}
