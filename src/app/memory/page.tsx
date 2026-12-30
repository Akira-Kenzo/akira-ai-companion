import { MemoryManager } from "@/components/memory/MemoryManager";
import { PageShell } from "@/components/ui/PageShell";

export const dynamic = "force-dynamic";

export default function MemoryPage() {
  return (
    <PageShell title="Memory" subtitle="Everything Akira remembers about you two">
      <MemoryManager />
    </PageShell>
  );
}
