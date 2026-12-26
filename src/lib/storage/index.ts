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

export function isImageKitConfigured(): boolean {
  return Boolean(
    process.env.IMAGEKIT_PUBLIC_KEY &&
      process.env.IMAGEKIT_PRIVATE_KEY &&
      process.env.IMAGEKIT_URL_ENDPOINT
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
  provider: 'imagekit' | 'r2' | 'local';
  method: 'POST' | 'PUT';
  storageKey: string;
  uploadUrl: string;
  publicUrl: string;
  formFields?: Record<string, string>;
  expiresInSeconds: number;
}> {
  const storageKey = createStorageKey(params.scope, params.mimeType);
  const expiresInSeconds = 300;

  // 1. Primary zero-credit-card free-tier CDN storage: ImageKit (20 GB/mo bandwidth + 3 GB storage, auto-WebP CDN)
  if (isImageKitConfigured()) {
    const publicKey = process.env.IMAGEKIT_PUBLIC_KEY!;
    const privateKey = process.env.IMAGEKIT_PRIVATE_KEY!;
    const urlEndpoint = process.env.IMAGEKIT_URL_ENDPOINT!.replace(/\/$/, '');
    const token = crypto.randomUUID();
    const expire = String(Math.floor(Date.now() / 1000) + expiresInSeconds);
    const signature = crypto.createHmac('sha1', privateKey).update(token + expire).digest('hex');
    const ext = EXT_BY_MIME[params.mimeType] || 'webp';
    const fileName = `${newId('img')}.${ext}`;
    const folder = `/ajeeb/${params.scope}`;

    return {
      provider: 'imagekit',
      method: 'POST',
      storageKey: `${folder.slice(1)}/${fileName}`,
      uploadUrl: 'https://upload.imagekit.io/api/v1/files/upload',
      publicUrl: `${urlEndpoint}${folder}/${fileName}`,
      formFields: {
        publicKey,
        token,
        expire,
        signature,
        fileName,
        folder,
        useUniqueFileName: 'false',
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
