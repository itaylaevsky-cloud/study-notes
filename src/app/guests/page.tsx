import { notFound } from "next/navigation";
import { TopBar } from "@/components/ui";
import { SetupNeeded } from "@/components/SetupNeeded";
import { studentCourse } from "@/lib/mode";
import { courseChoices, currentGuest, listGuests } from "@/lib/server/guests";
import { GuestManager } from "./GuestManager";

export const dynamic = "force-dynamic";

/** The owner's control screen: who else may enter, and which courses each of them sees. */
export default async function GuestsPage() {
  if (studentCourse() || (await currentGuest())) notFound();
  let data;
  try {
    data = await Promise.all([listGuests(), courseChoices()]);
  } catch (e) {
    return (
      <main>
        <TopBar back="/settings" title="אורחים" />
        <SetupNeeded error={e} />
      </main>
    );
  }
  return (
    <main>
      <TopBar back="/settings" title="אורחים" />
      <GuestManager initial={data[0]} courses={data[1]} />
    </main>
  );
}
