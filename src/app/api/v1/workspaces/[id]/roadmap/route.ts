import { requireWorkspaceMember } from '@/server/auth/session';
import { handleApiError, jsonError, jsonOk } from '@/server/http/api-helpers';
import { buildRoadmapPayload, getRepository } from '@/server/repositories';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await requireWorkspaceMember(id);
    const repo = getRepository();
    const roadmap = await buildRoadmapPayload(repo, id);
    if (!roadmap) {
      return jsonError(404, 'WORKSPACE_NOT_FOUND', 'Workspace not found.');
    }
    return jsonOk(roadmap);
  } catch (err) {
    return handleApiError(err);
  }
}
