import { updateAllocationSchema } from '@/lib/validation/schemas';
import { requireWorkspaceMember } from '@/server/auth/session';
import { handleApiError, jsonOk, parseJsonBody } from '@/server/http/api-helpers';
import { getRepository } from '@/server/repositories';

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await requireWorkspaceMember(id);
    const body = await parseJsonBody(request, updateAllocationSchema);
    const repo = getRepository();
    const allocationRule = await repo.updateAllocationRule(id, body);
    return jsonOk({ allocationRule });
  } catch (err) {
    return handleApiError(err);
  }
}
