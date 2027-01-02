import DashboardShell from "@/components/dashboard/DashboardShell";
import { requireAuthPage } from "@/lib/rbac";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAuthPage();
  const role = session.user.role ?? "USER";
  const isStaff = role === "ADMIN" || role === "MODERATOR";

  if (!isStaff) {
    return <>{children}</>;
  }

  return (
    <DashboardShell
      user={{
        name: session.user.name,
        email: session.user.email,
        role,
      }}
    >
      {children}
    </DashboardShell>
  );
}
