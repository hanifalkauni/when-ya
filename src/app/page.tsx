import { redirect } from 'next/navigation';
import { DashboardShell } from '@/components/roadmap/dashboard-shell';
import { getCurrentUser } from '@/server/auth/session';
import { DEMO_WORKSPACE_ID, getRepository } from '@/server/repositories';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const repo = getRepository();
  let workspaceId = DEMO_WORKSPACE_ID;

  const list = await repo.listWorkspacesForUser(user.id);
  if (list[0]) {
    workspaceId = list[0].id;
  } else if (!user.isDemo) {
    const created = await repo.createWorkspace(user.id, {
      name: `${user.fullName}'s Couple Plan`,
      partnerALabel: user.fullName.split(' ')[0] ?? 'Partner A',
      partnerBLabel: 'Partner B',
      partnerAMonthly: 3_000_000,
      partnerBMonthly: 2_000_000,
      contributionDay: 25,
      inflationEnabled: false,
      inflationRateBps: 400,
    });
    workspaceId = created.id;
  }

  return <DashboardShell initialWorkspaceId={workspaceId} />;
}
