import { NextRequest } from 'next/server';
import { getCurrentUser, hasMinRole } from '@/lib/auth';
import { runExpiryCleanup } from '@/lib/expiry';
import { ApiError, getClientIp, jsonError, jsonOk } from '@/lib/http';

async function handleExpire(req: NextRequest) {
  try {
    const authHeader = req.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;
    let authorized = false;
    let actor: { id?: string | null; role?: string | null; ipAddress?: string | null } = {
      ipAddress: getClientIp(req),
      role: 'system_cron',
    };

    if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
      authorized = true;
    } else {
      const user = await getCurrentUser();
      if (user && hasMinRole(user.role, 'admin')) {
        authorized = true;
        actor = { id: user.id, role: user.role, ipAddress: getClientIp(req) };
      }
    }

    if (!authorized) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Valid CRON_SECRET or admin session required.');
    }

    const result = await runExpiryCleanup(actor);
    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}

// Vercel Cron invokes configured paths with GET.
export async function GET(req: NextRequest) {
  return handleExpire(req);
}

export async function POST(req: NextRequest) {
  return handleExpire(req);
}
