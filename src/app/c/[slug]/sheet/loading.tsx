import { Skeleton } from "@/components/ui";

// Shown at once when the summary opens: a clear "loading" card (the sheet is long and full of
// formulas), above a skeleton in the shape of the real page so nothing jumps when it arrives.
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="טוען את דף הסיכום">
      <div className="flex min-h-14 items-center gap-2">
        <span className="flex h-11 w-11 items-center justify-center text-2xl opacity-40" aria-hidden>
          →
        </span>
        <span className="text-lg font-semibold text-accent">דף הסיכום</span>
      </div>
      <div className="sheet-loader rounded-2xl bg-card p-5 text-center ring-1 ring-line">
        <span className="sheet-loader-book" aria-hidden>
          📖
        </span>
        <div className="mt-1 text-[17px] font-bold text-accent">טוען את דף הסיכום...</div>
        <div className="sheet-loader-bar mx-auto mt-3 max-w-60" role="progressbar" aria-label="טוען" />
        <p className="sheet-loader-tip mt-3 text-[13.5px] text-muted">הדף ארוך ומלא נוסחאות, עוד רגע הוא כאן.</p>
      </div>
      <div className="mt-4 space-y-4">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    </div>
  );
}
