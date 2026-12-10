import { Skeleton } from "@/components/ui";

// Shown at once while a screen's data loads (the database is in Korea, so this can take a moment).
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="טוען">
      <div className="flex min-h-14 items-center">
        <Skeleton className="h-6 w-32" />
      </div>
      <Skeleton className="mt-1 h-28 w-full" />
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
      <Skeleton className="mt-6 h-16 w-full" />
      <Skeleton className="mt-2 h-16 w-full" />
    </div>
  );
}
