import { reorderGoalsSchema } from '@/lib/validation/schemas';
import { requireWorkspaceMember } from '@/server/auth/session';
import { handleApiError, jsonOk, parseJsonBody } from '@/server/http/api-helpers';
import { getRepository } from '@/server/repositories';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await requireWorkspaceMember(id);
    const body = await parseJsonBody(request, reorderGoalsSchema);
    const repo = getRepository();
    const goals = await repo.reorderGoals(id, body.orderedGoalIds);
    return jsonOk({ goals });
  } catch (err) {
    return handleApiError(err);
  }
}
