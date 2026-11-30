import { presignReceiptSchema } from '@/lib/validation/schemas';
import { requireWorkspaceMember } from '@/server/auth/session';
import { handleApiError, jsonError, jsonOk, parseJsonBody } from '@/server/http/api-helpers';
import {
  buildScopedReceiptPath,
  createReceiptUploadTarget,
  uploadVercelBlobReceipt,
} from '@/server/storage/receipts';

const ALLOWED_MIME_TYPES = new Set([
  'image/webp',
  'image/jpeg',
  'image/png',
  'application/pdf',
]);
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await requireWorkspaceMember(id);

    const contentTypeHeader = request.headers.get('content-type') ?? '';
    if (contentTypeHeader.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      const requestedPath = formData.get('storagePath');

      if (!(file instanceof File)) {
        return jsonError(400, 'INVALID_FILE', 'Missing receipt file.');
      }
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        return jsonError(400, 'INVALID_FILE_TYPE', 'Unsupported receipt MIME type.');
      }
      if (file.size <= 0 || file.size > MAX_RECEIPT_BYTES) {
        return jsonError(400, 'FILE_TOO_LARGE', 'Receipt file must be 5 MB or smaller.');
      }

      const safeStoragePath =
        typeof requestedPath === 'string' && requestedPath.startsWith(`${id}/`)
          ? requestedPath
          : buildScopedReceiptPath(id, crypto.randomUUID(), file.type);

      const buffer = Buffer.from(await file.arrayBuffer());
      const blobUrl = await uploadVercelBlobReceipt({
        storagePath: safeStoragePath,
        body: buffer,
        contentType: file.type,
      });

      return jsonOk({ storagePath: blobUrl });
    }

    const body = await parseJsonBody(request, presignReceiptSchema);
    const target = await createReceiptUploadTarget({
      workspaceId: id,
      logId: body.logId,
      contentType: body.contentType,
    });
    return jsonOk(target);
  } catch (err) {
    return handleApiError(err);
  }
}
