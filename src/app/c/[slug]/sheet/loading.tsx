import { Skeleton } from "@/components/ui";

export default function Loading() {
  return (
    <div aria-busy="true" aria-label="טוען את דף הסיכום">
      <div className="flex min-h-14 items-center">
        <Skeleton className="h-6 w-40" />
      </div>
      <Skeleton className="h-10 w-full" />
      <Skeleton className="mt-5 h-7 w-48" />
      <Skeleton className="mt-3 h-24 w-full" />
      <Skeleton className="mt-3 h-36 w-full" />
      <Skeleton className="mt-3 h-24 w-full" />
    </div>
  );
}
