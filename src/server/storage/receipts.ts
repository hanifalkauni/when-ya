import crypto from 'node:crypto';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { put } from '@vercel/blob';

export interface PresignUploadResult {
  provider: 'r2' | 'vercel_blob' | 'local_demo';
  storagePath: string;
  uploadUrl: string | null;
  method: 'PUT' | 'POST';
}

function getR2Client(): { client: S3Client; bucket: string } | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.R2_BUCKET_NAME?.trim();

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  return { client, bucket };
}

export function buildScopedReceiptPath(
  workspaceId: string,
  logId: string,
  contentType: string
): string {
  const ext = contentType === 'application/pdf' ? 'pdf' : 'webp';
  const safeWs = workspaceId.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeLog = logId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `${safeWs}/${safeLog}.${ext}`;
}

export async function createReceiptUploadTarget(params: {
  workspaceId: string;
  logId?: string;
  contentType: string;
}): Promise<PresignUploadResult> {
  const logId = params.logId ?? crypto.randomUUID();
  const storagePath = buildScopedReceiptPath(params.workspaceId, logId, params.contentType);

  const r2 = getR2Client();
  if (r2) {
    const command = new PutObjectCommand({
      Bucket: r2.bucket,
      Key: storagePath,
      ContentType: params.contentType,
    });
    const uploadUrl = await getSignedUrl(r2.client, command, { expiresIn: 300 });
    return {
      provider: 'r2',
      storagePath,
      uploadUrl,
      method: 'PUT',
    };
  }

  if (process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
    return {
      provider: 'vercel_blob',
      storagePath,
      uploadUrl: `/api/v1/workspaces/${params.workspaceId}/receipts/presign`,
      method: 'POST',
    };
  }

  return {
    provider: 'local_demo',
    storagePath,
    uploadUrl: null,
    method: 'POST',
  };
}

export async function uploadVercelBlobReceipt(params: {
  storagePath: string;
  body: Buffer;
  contentType: string;
}): Promise<string> {
  const blob = await put(params.storagePath, params.body, {
    access: 'public',
    contentType: params.contentType,
    addRandomSuffix: true,
  });
  return blob.url;
}

export async function getReceiptAccessUrl(storagePath: string): Promise<string | null> {
  if (!storagePath) return null;

  if (storagePath.startsWith('data:') || storagePath.startsWith('https://')) {
    return storagePath;
  }

  const r2 = getR2Client();
  if (r2) {
    const command = new GetObjectCommand({
      Bucket: r2.bucket,
      Key: storagePath,
    });
    return getSignedUrl(r2.client, command, { expiresIn: 300 });
  }

  return null;
}
