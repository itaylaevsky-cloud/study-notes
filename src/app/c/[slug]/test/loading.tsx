import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="מכין מבחן">
      <div className="flex min-h-14 items-center">
        <Skeleton className="h-6 w-40" />
      </div>
      <Skeleton className="h-2 w-full" />
      <Skeleton className="mt-4 h-24 w-full" />
      {[0, 1, 2, 3].map((k) => (
        <Skeleton key={k} className="mt-2 h-14 w-full" />
      ))}
    </div>
  );
}
