import { requireUser } from '@/server/auth/session';
import { handleApiError, jsonError, jsonOk } from '@/server/http/api-helpers';
import { getRepository } from '@/server/repositories';
import { hashToken } from '@/server/security/crypto';

export async function POST(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const user = await requireUser();
    const repo = getRepository();
    const invitation = await repo.acceptInvitation(hashToken(token), user.id);
    if (!invitation) {
      return jsonError(404, 'INVITATION_INVALID', 'Invitation is invalid or has expired.');
    }
    return jsonOk({ invitation });
  } catch (err) {
    return handleApiError(err);
  }
}
