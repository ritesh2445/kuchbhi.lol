import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import crypto from 'node:crypto';
import path from 'node:path';
import { hmacSha256Hex, safeCompareHex } from '../crypto';
import { newId } from '../ids';

export const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
  );
}

function getUploadSigningSecret(): string {
  return process.env.SESSION_SECRET || 'dev-upload-signing-secret';
}

export function createStorageKey(scope: 'tasks' | 'avatars' | 'messages', mimeType: string): string {
  const ext = EXT_BY_MIME[mimeType] || 'bin';
  return `${scope}/${new Date().toISOString().slice(0, 10)}/${newId('img')}.${ext}`;
}

export function signLocalUpload(storageKey: string, mimeType: string, maxBytes: number, expiresUnix: number): string {
  return hmacSha256Hex(getUploadSigningSecret(), `${storageKey}|${mimeType}|${maxBytes}|${expiresUnix}`);
}

export function verifyLocalUploadSignature(
  storageKey: string,
  mimeType: string,
  maxBytes: number,
  expiresUnix: number,
  signature: string
): boolean {
  if (Date.now() > expiresUnix * 1000) return false;
  if (storageKey.includes('..') || path.isAbsolute(storageKey)) return false;
  const expected = signLocalUpload(storageKey, mimeType, maxBytes, expiresUnix);
  return safeCompareHex(expected, signature);
}

export async function createSignedUpload(params: {
  scope: 'tasks' | 'avatars' | 'messages';
  mimeType: string;
  sizeBytes: number;
}): Promise<{
  provider: 'cloudinary' | 'r2' | 'local';
  method: 'POST' | 'PUT';
  storageKey: string;
  uploadUrl: string;
  publicUrl: string;
  formFields?: Record<string, string>;
  expiresInSeconds: number;
}> {
  const storageKey = createStorageKey(params.scope, params.mimeType);
  const expiresInSeconds = 300;

  // 1. Primary zero-credit-card free-tier CDN storage: Cloudinary (25 GB free/mo, auto-WebP/AVIF)
  if (isCloudinaryConfigured()) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
    const apiKey = process.env.CLOUDINARY_API_KEY!;
    const apiSecret = process.env.CLOUDINARY_API_SECRET!;
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `ajeeb/${params.scope}`;
    const publicId = newId('img');
    const toSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(toSign).digest('hex');

    return {
      provider: 'cloudinary',
      method: 'POST',
      storageKey: `${folder}/${publicId}`,
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      publicUrl: `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto/${folder}/${publicId}`,
      formFields: {
        api_key: apiKey,
        timestamp: String(timestamp),
        folder,
        public_id: publicId,
        signature,
      },
      expiresInSeconds,
    };
  }

  // 2. Optional Cloudflare R2 S3-compatible signed PUT
  if (isR2Configured()) {
    const client = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
      },
    });
    const cmd = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: storageKey,
      ContentType: params.mimeType,
      ContentLength: params.sizeBytes,
    });
    const uploadUrl = await getSignedUrl(client, cmd, { expiresIn: expiresInSeconds });
    const base = (process.env.R2_PUBLIC_BASE_URL || '').replace(/\/$/, '');
    const publicUrl = base ? `${base}/${storageKey}` : uploadUrl.split('?')[0]!;
    return { provider: 'r2', method: 'PUT', storageKey, uploadUrl, publicUrl, expiresInSeconds };
  }

  // 3. Safe local disk signed-upload adapter (dev/testing fallback)
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const sig = signLocalUpload(storageKey, params.mimeType, MAX_UPLOAD_BYTES, exp);
  const qs = new URLSearchParams({
    key: storageKey,
    mime: params.mimeType,
    max: String(MAX_UPLOAD_BYTES),
    exp: String(exp),
    sig,
  });
  return {
    provider: 'local',
    method: 'PUT',
    storageKey,
    uploadUrl: `/api/uploads/local?${qs.toString()}`,
    publicUrl: `/api/uploads/file/${storageKey}`,
    expiresInSeconds,
  };
}

export function sniffImageMime(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return 'image/gif';
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}
