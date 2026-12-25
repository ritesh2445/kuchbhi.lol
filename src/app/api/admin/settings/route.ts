import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { getCommissionRateBps, getFeatureFlags, getHomepageAnnouncement, setSetting } from '@/lib/settings';
import { assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { logAudit } from '@/lib/audit';

const settingsPatchSchema = z.object({
  commissionRateBps: z.number().int().min(0).max(5000).optional(),
  homepageAnnouncement: z
    .object({
      enabled: z.boolean(),
      text: z.string().trim().min(1).max(160),
      ctaLabel: z.string().trim().min(1).max(32),
      ctaHref: z.string().trim().startsWith('/'),
    })
    .optional(),
  featureFlags: z.record(z.boolean()).optional(),
});

export async function GET() {
  try {
    await requireRole('admin');
    const [commissionRateBps, homepageAnnouncement, featureFlags] = await Promise.all([
      getCommissionRateBps(),
      getHomepageAnnouncement(),
      getFeatureFlags(),
    ]);
    return jsonOk({ commissionRateBps, homepageAnnouncement, featureFlags });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    assertCsrf(req);
    const actor = await requireRole('admin');
    const data = settingsPatchSchema.parse(await req.json());

    if (data.commissionRateBps !== undefined) {
      await setSetting('commission_rate_bps', data.commissionRateBps, actor.id);
    }
    if (data.homepageAnnouncement !== undefined) {
      await setSetting('homepage_announcement', data.homepageAnnouncement, actor.id);
    }
    if (data.featureFlags !== undefined) {
      const current = await getFeatureFlags();
      await setSetting('feature_flags', { ...current, ...data.featureFlags }, actor.id);
    }

    await logAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'admin.settings_updated',
      entityType: 'platform_settings',
      ipAddress: getClientIp(req),
      metadata: data as Record<string, unknown>,
    });

    return jsonOk({ updated: true });
  } catch (err) {
    return jsonError(err);
  }
}
