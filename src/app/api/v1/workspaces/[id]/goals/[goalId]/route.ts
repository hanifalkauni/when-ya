import { updateGoalSchema } from '@/lib/validation/schemas';
import { requireWorkspaceMember } from '@/server/auth/session';
import { handleApiError, jsonError, jsonOk, parseJsonBody } from '@/server/http/api-helpers';
import { getRepository } from '@/server/repositories';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; goalId: string }> }
) {
  try {
    const { id, goalId } = await context.params;
    await requireWorkspaceMember(id);
    const body = await parseJsonBody(request, updateGoalSchema);
    const repo = getRepository();
    const goal = await repo.updateGoal(id, goalId, body);
    if (!goal) {
      return jsonError(404, 'GOAL_NOT_FOUND', 'Goal not found.');
    }
    return jsonOk({ goal });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; goalId: string }> }
) {
  try {
    const { id, goalId } = await context.params;
    await requireWorkspaceMember(id);
    const repo = getRepository();
    const deleted = await repo.deleteGoal(id, goalId);
    if (!deleted) {
      return jsonError(404, 'GOAL_NOT_FOUND', 'Goal not found.');
    }
    return jsonOk({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
