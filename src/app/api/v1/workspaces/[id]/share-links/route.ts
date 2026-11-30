import { createShareLinkSchema } from '@/lib/validation/schemas';
import { requireWorkspaceMember } from '@/server/auth/session';
import { handleApiError, jsonOk, parseJsonBody } from '@/server/http/api-helpers';
import { getRepository } from '@/server/repositories';
import { generateSecureToken, hashPasscode, hashToken } from '@/server/security/crypto';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await requireWorkspaceMember(id);
    const repo = getRepository();
    const shareLinks = await repo.listShareLinks(id);
    return jsonOk({ shareLinks });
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
    const body = await parseJsonBody(request, createShareLinkSchema);

    const rawToken = generateSecureToken(32);
    const tokenHash = hashToken(rawToken);
    const passcodeHash = body.passcode ? hashPasscode(body.passcode) : null;
    const expiresAt = body.expiresInDays
      ? new Date(Date.now() + body.expiresInDays * 86_400_000).toISOString()
      : null;

    const repo = getRepository();
    const shareLink = await repo.createShareLink(id, {
      tokenHash,
      passcodeHash,
      allowSimulator: body.allowSimulator,
      showReceipts: body.showReceipts,
      expiresAt,
    });

    return jsonOk(
      {
        shareLink,
        rawToken,
        partnerPath: `/partner/${rawToken}`,
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
