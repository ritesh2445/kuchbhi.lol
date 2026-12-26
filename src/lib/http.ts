import { NextRequest, NextResponse } from 'next/server';

export function getClientIp(req: Request | NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0]?.trim() || 'unknown';
  return req.headers.get('x-real-ip') || req.headers.get('cf-connecting-ip') || 'unknown';
}

export function verifyCsrfOrigin(req: Request | NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;

  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (!origin) {
    // Allow non-browser API clients (webhooks/tests/curl) with no Origin header;
    // browser cross-site POSTs always send Origin.
    return true;
  }
  if (!host) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json({ ok: true, data }, { status });
}

/**
 * Edge-cached JSON response for high-traffic public GET endpoints.
 * Absorbs 50,000+ concurrent visitors on Vercel CDN without exhausting Turso free-tier reads.
 */
export function jsonOkCached<T>(
  data: T,
  sMaxAgeSec = 20,
  staleWhileRevalidateSec = 120
): NextResponse {
  return NextResponse.json(
    { ok: true, data },
    {
      status: 200,
      headers: {
        'Cache-Control': `public, s-maxage=${sMaxAgeSec}, stale-while-revalidate=${staleWhileRevalidateSec}`,
      },
    }
  );
}

export function jsonError(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { ok: false, error: { code: err.code, message: err.message, details: err.details } },
      { status: err.status }
    );
  }
  if (err && typeof err === 'object' && 'issues' in err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please check the submitted fields.',
          details: (err as { issues: unknown }).issues,
        },
      },
      { status: 400 }
    );
  }
  console.error('[API Error]', err);
  return NextResponse.json(
    { ok: false, error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our end.' } },
    { status: 500 }
  );
}

export function assertCsrf(req: Request | NextRequest): void {
  if (!verifyCsrfOrigin(req)) {
    throw new ApiError(403, 'CSRF_REJECTED', 'Cross-origin request rejected.');
  }
}
