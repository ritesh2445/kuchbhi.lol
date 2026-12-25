import { NextRequest } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_UPLOAD_BYTES,
  sniffImageMime,
  verifyLocalUploadSignature,
} from '@/lib/storage';
import { ApiError, jsonError, jsonOk } from '@/lib/http';

export async function PUT(req: NextRequest) {
  try {
    const key = req.nextUrl.searchParams.get('key') || '';
    const mime = req.nextUrl.searchParams.get('mime') || '';
    const max = Number(req.nextUrl.searchParams.get('max') || MAX_UPLOAD_BYTES);
    const exp = Number(req.nextUrl.searchParams.get('exp') || 0);
    const sig = req.nextUrl.searchParams.get('sig') || '';

    if (!ALLOWED_IMAGE_TYPES.has(mime)) {
      throw new ApiError(400, 'INVALID_FILE_TYPE', 'Disallowed MIME type.');
    }
    if (!verifyLocalUploadSignature(key, mime, max, exp, sig)) {
      throw new ApiError(403, 'INVALID_UPLOAD_SIGNATURE', 'Signed upload URL is invalid or expired.');
    }

    const buf = Buffer.from(await req.arrayBuffer());
    if (buf.length === 0 || buf.length > Math.min(max, MAX_UPLOAD_BYTES)) {
      throw new ApiError(400, 'INVALID_FILE_SIZE', 'Image must be between 1 byte and 5 MB.');
    }

    const sniffed = sniffImageMime(buf);
    if (!sniffed || sniffed !== mime) {
      throw new ApiError(400, 'MIME_MISMATCH', 'File contents do not match declared image type.');
    }

    const targetDir = process.env.VERCEL
      ? path.resolve('/tmp', 'kuchbhi-uploads')
      : path.resolve(process.cwd(), 'data', 'uploads');
    const targetPath = path.resolve(targetDir, key);
    if (!targetPath.startsWith(targetDir + path.sep)) {
      throw new ApiError(400, 'INVALID_PATH', 'Invalid upload key.');
    }
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buf);

    return jsonOk({ storageKey: key, publicUrl: `/api/uploads/file/${key}`, sizeBytes: buf.length });
  } catch (err) {
    return jsonError(err);
  }
}
