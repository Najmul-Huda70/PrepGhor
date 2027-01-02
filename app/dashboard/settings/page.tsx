import SettingsPanel from "@/components/dashboard/SettingsPanel";
import { requireRolePage } from "@/lib/rbac";

export default async function SettingsPage() {
  const session = await requireRolePage(["ADMIN", "MODERATOR"], "/dashboard");

  return (
    <SettingsPanel
      user={{
        name: session.user.name,
        email: session.user.email,
        role: session.user.role ?? "USER",
      }}
    />
  );
}
