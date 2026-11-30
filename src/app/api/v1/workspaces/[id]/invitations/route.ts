import { createInvitationSchema } from '@/lib/validation/schemas';
import { requireWorkspaceMember } from '@/server/auth/session';
import { handleApiError, jsonOk, parseJsonBody } from '@/server/http/api-helpers';
import { getRepository } from '@/server/repositories';
import { generateSecureToken, hashToken } from '@/server/security/crypto';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await requireWorkspaceMember(id);
    const repo = getRepository();
    const invitations = await repo.listInvitations(id);
    return jsonOk({ invitations });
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
    await requireWorkspaceMember(id, 'owner');
    const body = await parseJsonBody(request, createInvitationSchema);

    const rawToken = generateSecureToken(24);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString();

    const repo = getRepository();
    const invitation = await repo.createInvitation(id, {
      invitedEmail: body.invitedEmail,
      partnerSlot: body.partnerSlot,
      tokenHash,
      expiresAt,
    });

    return jsonOk(
      {
        invitation,
        rawToken,
        invitePath: `/invite/${rawToken}`,
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
