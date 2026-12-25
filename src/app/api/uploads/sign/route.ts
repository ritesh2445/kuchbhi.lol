import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES, createSignedUpload } from '@/lib/storage';
import { ApiError, assertCsrf, jsonError, jsonOk } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';

const signUploadSchema = z.object({
  scope: z.enum(['tasks', 'avatars', 'messages']).default('tasks'),
  mimeType: z.string(),
  sizeBytes: z.number().int().positive().max(MAX_UPLOAD_BYTES, 'Max image size is 5 MB.'),
});

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const user = await requireUser();
    enforceRateLimit(`upload:${user.id}`, RATE_LIMITS.upload);

    const data = signUploadSchema.parse(await req.json());
    if (!ALLOWED_IMAGE_TYPES.has(data.mimeType)) {
      throw new ApiError(400, 'INVALID_FILE_TYPE', 'Only JPEG, PNG, WebP, and GIF images are allowed.');
    }

    const signed = await createSignedUpload(data);
    return jsonOk(signed);
  } catch (err) {
    return jsonError(err);
  }
}
