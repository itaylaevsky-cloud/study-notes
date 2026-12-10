import { TopBar } from "@/components/ui";
import { ImportScreen } from "./ImportScreen";

export default function ImportPage() {
  return (
    <main>
      <TopBar back="/" title="ייבוא סיכום" />
      <ImportScreen />
    </main>
  );
}
