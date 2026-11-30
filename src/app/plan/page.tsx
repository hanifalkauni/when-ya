import type { Metadata } from 'next';
import { LocalPlanWorkspace } from '@/components/plan/local-plan-workspace';

export const metadata: Metadata = {
  title: 'Local Budget Planner — when-ya',
  description:
    'Plan multiple financial goals, income sources, budgeted outcomes, timeline estimates, and hard-deadline reverse calculations locally in your browser.',
};

export default function PlanPage() {
  return <LocalPlanWorkspace />;
}
