import {
  calculateRequiredMonthlySavings,
  formatIsoDate,
  monthsBetweenUtc,
  toUtcMidnight,
} from '@/lib/finance';
import { reverseCalcSchema } from '@/lib/validation/schemas';
import { requireWorkspaceMember } from '@/server/auth/session';
import { handleApiError, jsonError, jsonOk, parseJsonBody } from '@/server/http/api-helpers';
import { getRepository } from '@/server/repositories';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await requireWorkspaceMember(id);
    const body = await parseJsonBody(request, reverseCalcSchema);

    const repo = getRepository();
    const workspace = await repo.getWorkspace(id);
    if (!workspace) {
      return jsonError(404, 'WORKSPACE_NOT_FOUND', 'Workspace not found.');
    }

    const todayIso = formatIsoDate(toUtcMidnight(new Date()));
    const monthsRemaining = monthsBetweenUtc(todayIso, body.desiredTargetDate);

    const inflationRateBps = body.includeWorkspaceInflation
      ? workspace.inflationRateBps
      : 0;

    const result = calculateRequiredMonthlySavings({
      targetAmount: body.targetAmount,
      currentBalance: body.currentBalance,
      monthsRemaining,
      expectedAnnualYieldBps: body.expectedAnnualYieldBps,
      inflationRateBps,
    });

    const currentMonthlyCapacity = workspace.partnerAMonthly + workspace.partnerBMonthly;
    const capacityDelta = result.requiredMonthly - currentMonthlyCapacity;
    const combinedIncome =
      (workspace.partnerAIncome ?? 0) + (workspace.partnerBIncome ?? 0);
    const incomeSharePct =
      combinedIncome > 0
        ? Math.round((result.requiredMonthly / combinedIncome) * 1000) / 10
        : null;

    return jsonOk({
      ...result,
      monthsRemaining: Math.max(0, Math.round(monthsRemaining * 10) / 10),
      currentMonthlyCapacity,
      capacityDelta,
      exceedsIncomeGuardrail: incomeSharePct !== null && incomeSharePct > 60,
      incomeSharePct,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
