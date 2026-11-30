import { createGoalSchema } from '@/lib/validation/schemas';
import { requireWorkspaceMember } from '@/server/auth/session';
import { handleApiError, jsonOk, parseJsonBody } from '@/server/http/api-helpers';
import { getRepository } from '@/server/repositories';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await requireWorkspaceMember(id);
    const body = await parseJsonBody(request, createGoalSchema);
    const repo = getRepository();
    const goal = await repo.createGoal(id, body);
    return jsonOk({ goal }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
