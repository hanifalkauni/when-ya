import { partnerViewSchema } from '@/lib/validation/schemas';
import { handleApiError, jsonError, jsonOk } from '@/server/http/api-helpers';
import {
  buildRoadmapPayload,
  getRepository,
  type PartnerViewPayload,
} from '@/server/repositories';
import { hashToken, verifyPasscode } from '@/server/security/crypto';
import { checkPartnerPasscodeRateLimit } from '@/server/security/rate-limit';

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const repo = getRepository();
    const link = await repo.findShareLinkByTokenHash(hashToken(token));

    if (
      !link ||
      link.revokedAt ||
      (link.expiresAt && new Date(link.expiresAt).getTime() < Date.now())
    ) {
      return jsonError(404, 'LINK_EXPIRED', 'This Partner Mode link is invalid or has expired.');
    }

    let passcode: string | undefined;
    try {
      const text = await request.text();
      if (text) {
        const parsed = partnerViewSchema.parse(JSON.parse(text));
        passcode = parsed.passcode;
      }
    } catch {
      return jsonError(400, 'INVALID_INPUT', 'Invalid passcode payload.');
    }

    if (link.hasPasscode && link.passcodeHash) {
      if (!passcode) {
        return jsonOk({ requiresPasscode: true }, 200);
      }

      const ip =
        request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown-ip';
      const rateLimit = await checkPartnerPasscodeRateLimit(`${ip}:${link.id}`);
      if (!rateLimit.allowed) {
        return jsonError(
          429,
          'RATE_LIMITED',
          'Too many passcode attempts. Please try again in 15 minutes.'
        );
      }

      if (!verifyPasscode(passcode, link.passcodeHash)) {
        return jsonError(401, 'INVALID_PASSCODE', 'Incorrect passcode.');
      }
    }

    const roadmap = await buildRoadmapPayload(repo, link.workspaceId);
    if (!roadmap) {
      return jsonError(404, 'LINK_EXPIRED', 'Workspace not found.');
    }

    const sanitizedContributions = roadmap.contributions.map((c) => ({
      ...c,
      loggedByUserId: null,
      receiptStoragePath: link.showReceipts ? c.receiptStoragePath : null,
    }));

    const payload: PartnerViewPayload = {
      workspace: {
        id: roadmap.workspace.id,
        name: roadmap.workspace.name,
        currencyCode: roadmap.workspace.currencyCode,
        partnerALabel: roadmap.workspace.partnerALabel,
        partnerBLabel: roadmap.workspace.partnerBLabel,
        partnerAMonthly: roadmap.workspace.partnerAMonthly,
        partnerBMonthly: roadmap.workspace.partnerBMonthly,
        contributionDay: roadmap.workspace.contributionDay,
        planStartDate: roadmap.workspace.planStartDate,
        inflationEnabled: roadmap.workspace.inflationEnabled,
        inflationRateBps: roadmap.workspace.inflationRateBps,
      },
      goals: roadmap.goals,
      allocationRule: roadmap.allocationRule,
      contributions: sanitizedContributions,
      partnerBreakdown: roadmap.partnerBreakdown,
      simulation: roadmap.simulation,
      trajectory: roadmap.trajectory,
      permissions: {
        allowSimulator: link.allowSimulator,
        showReceipts: link.showReceipts,
      },
    };

    return jsonOk({ requiresPasscode: false, data: payload });
  } catch (err) {
    return handleApiError(err);
  }
}
