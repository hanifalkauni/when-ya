import { AuthorizationError, requireWorkspaceMember } from '@/server/auth/session';
import { handleApiError, jsonError, jsonOk } from '@/server/http/api-helpers';
import { getRepository } from '@/server/repositories';
import { hashToken } from '@/server/security/crypto';
import { getReceiptAccessUrl } from '@/server/storage/receipts';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; logId: string }> }
) {
  try {
    const { id, logId } = await context.params;
    const url = new URL(request.url);
    const partnerToken =
      request.headers.get('x-partner-token') ?? url.searchParams.get('token');

    const repo = getRepository();

    if (partnerToken) {
      const link = await repo.findShareLinkByTokenHash(hashToken(partnerToken));
      if (
        !link ||
        link.workspaceId !== id ||
        link.revokedAt ||
        (link.expiresAt && new Date(link.expiresAt).getTime() < Date.now()) ||
        !link.showReceipts
      ) {
        throw new AuthorizationError(403, 'FORBIDDEN', 'Receipt access denied.');
      }
    } else {
      await requireWorkspaceMember(id);
    }

    const log = await repo.getContributionById(id, logId);
    if (!log || !log.receiptStoragePath) {
      return jsonError(404, 'RECEIPT_NOT_FOUND', 'Receipt attachment not found.');
    }

    const signedUrl = await getReceiptAccessUrl(log.receiptStoragePath);
    if (!signedUrl) {
      return jsonError(404, 'RECEIPT_UNAVAILABLE', 'Receipt storage URL is unavailable.');
    }

    return jsonOk({ url: signedUrl });
  } catch (err) {
    return handleApiError(err);
  }
}
