import { NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, clearSessionCookie, revokeSessionByToken } from '@/lib/auth';
import { assertCsrf, jsonError, jsonOk } from '@/lib/http';

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const raw = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    await revokeSessionByToken(raw);
    const res = jsonOk({ loggedOut: true });
    clearSessionCookie(res);
    return res;
  } catch (err) {
    return jsonError(err);
  }
}
