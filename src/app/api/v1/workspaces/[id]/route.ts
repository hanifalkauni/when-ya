import { updateWorkspaceSchema } from '@/lib/validation/schemas';
import { requireWorkspaceMember } from '@/server/auth/session';
import { handleApiError, jsonError, jsonOk, parseJsonBody } from '@/server/http/api-helpers';
import { getRepository } from '@/server/repositories';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await requireWorkspaceMember(id);
    const body = await parseJsonBody(request, updateWorkspaceSchema);
    const repo = getRepository();
    const updated = await repo.updateWorkspace(id, body);
    if (!updated) {
      return jsonError(404, 'WORKSPACE_NOT_FOUND', 'Workspace not found.');
    }
    return jsonOk({ workspace: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
