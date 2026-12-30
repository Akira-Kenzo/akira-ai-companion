import { PageShell } from "@/components/ui/PageShell";
import { SettingsForm } from "@/components/settings/SettingsForm";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return (
    <PageShell title="Settings" subtitle="Tune how Akira knows and talks to you">
      <SettingsForm />
    </PageShell>
  );
}
