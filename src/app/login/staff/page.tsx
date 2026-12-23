// Old address of the code sign-in (it was staff only). Kept for saved links.
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/googleAuth";

export default async function StaffLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const q = await searchParams;
  redirect(`/login/code?next=${encodeURIComponent(safeNext(q.next))}`);
}
