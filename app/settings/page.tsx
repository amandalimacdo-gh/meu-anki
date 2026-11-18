import { getOptions } from "@/lib/queries";
import SettingsForm from "@/components/SettingsForm";
import PushToggle from "@/components/PushToggle";
import BackupTools from "@/components/BackupTools";
import LogoutButton from "@/components/LogoutButton";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const options = await getOptions();
  return (
    <main className="shell">
      <h1>Ajustes</h1>

      <h2>Notificações</h2>
      <PushToggle vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ""} />

      <h2>Agendamento</h2>
      <SettingsForm initial={options} />

      <h2>Backup</h2>
      <BackupTools />

      <h2>Conta</h2>
      <LogoutButton />
    </main>
  );
}
