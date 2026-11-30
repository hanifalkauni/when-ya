import { requireWorkspaceMember } from '@/server/auth/session';
import { handleApiError, jsonError, jsonOk } from '@/server/http/api-helpers';
import { getRepository } from '@/server/repositories';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; linkId: string }> }
) {
  try {
    const { id, linkId } = await context.params;
    await requireWorkspaceMember(id, 'owner');
    const repo = getRepository();
    const revoked = await repo.revokeShareLink(id, linkId);
    if (!revoked) {
      return jsonError(404, 'SHARE_LINK_NOT_FOUND', 'Share link not found.');
    }
    return jsonOk({ revoked: true });
  } catch (err) {
    return handleApiError(err);
  }
}
