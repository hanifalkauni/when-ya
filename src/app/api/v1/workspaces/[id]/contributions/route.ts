import { createContributionSchema } from '@/lib/validation/schemas';
import { requireWorkspaceMember } from '@/server/auth/session';
import { handleApiError, jsonOk, parseJsonBody } from '@/server/http/api-helpers';
import { getRepository } from '@/server/repositories';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await requireWorkspaceMember(id);
    const url = new URL(request.url);
    const goalId = url.searchParams.get('goalId') ?? undefined;
    const contributorSlot = url.searchParams.get('contributorSlot') ?? undefined;
    const month = url.searchParams.get('month') ?? undefined;
    const limit = Number(url.searchParams.get('limit') ?? '50');
    const offset = Number(url.searchParams.get('offset') ?? '0');

    const repo = getRepository();
    const result = await repo.listContributions(id, {
      goalId,
      contributorSlot,
      month,
      limit: Number.isFinite(limit) ? Math.min(200, Math.max(1, limit)) : 50,
      offset: Number.isFinite(offset) ? Math.max(0, offset) : 0,
    });
    return jsonOk(result);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { user } = await requireWorkspaceMember(id);
    const body = await parseJsonBody(request, createContributionSchema);
    const repo = getRepository();
    const result = await repo.logContribution(id, user.isDemo ? null : user.id, body);
    return jsonOk(result, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
