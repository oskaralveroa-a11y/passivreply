import { I18nProvider } from "@/lib/i18n/provider";
import { getI18n } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import DashboardShell from "@/components/dashboard-shell";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db/client";
import { getActiveWorkspaceForUser } from "@/lib/active-workspace";
import { canCreateAdditionalWorkspace } from "@/lib/workspace-policy";
import { zernioDryRunEnv } from "@/lib/processing-mode";
import { linkedAccountWhere } from "@/lib/instagram-accounts";
import { canManageWorkspace } from "@/lib/workspace-access";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("OpenReply - Open source Instagram comment-to-DM automation") };
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { locale } = await getI18n();
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const active = await getActiveWorkspaceForUser(session.user.id);
  const [actor, accounts] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { platformRole: true },
    }),
    prisma.instagramAccount.findMany({
      where: linkedAccountWhere(active.workspace.id),
      orderBy: { connectedAt: "desc" },
      select: { username: true },
    }),
  ]);

  return (
    <I18nProvider locale={locale}>
      <DashboardShell
        workspaceName={active.workspace.name}
        activeWorkspaceId={active.workspace.id}
        canCreateWorkspace={canCreateAdditionalWorkspace(actor?.platformRole)}
        isPlatformAdmin={actor?.platformRole === "PLATFORM_ADMIN"}
        workspaces={active.memberships.map((membership) => ({
          id: membership.workspace.id,
          name: membership.workspace.name,
          role: membership.role,
        }))}
        instagramUsername={accounts[0]?.username ?? null}
        instagramAccountCount={accounts.length}
        simulationMode={active.workspace.simulationMode}
        canManageSimulation={canManageWorkspace(active.role)}
        simulationLocked={zernioDryRunEnv()}
      >
        {children}
      </DashboardShell>
    </I18nProvider>
  );
}
