import { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { listCategories } from '@/lib/tasks';
import { getDb } from '@/db/client';
import { assertCsrf, getClientIp, jsonError, jsonOk } from '@/lib/http';
import { newId } from '@/lib/ids';
import { logAudit } from '@/lib/audit';

const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(50),
  description: z.string().trim().max(200).optional().default(''),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#C8FF00'),
  isSensitiveOptIn: z.boolean().optional().default(false),
});

export async function GET() {
  try {
    await requireRole('admin');
    const categories = await listCategories(true);
    return jsonOk({ categories });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    const actor = await requireRole('admin');
    const data = categoryCreateSchema.parse(await req.json());
    const slug = data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const id = newId('cat');
    const db = getDb();

    await db.execute({
      sql: `INSERT INTO task_categories (id, slug, name, description, icon, color, is_sensitive_opt_in, is_active, sort_order, created_at)
            VALUES (?, ?, ?, ?, 'sparkles', ?, ?, 1, 99, ?)`,
      args: [id, slug, data.name, data.description, data.color, data.isSensitiveOptIn ? 1 : 0, new Date().toISOString()],
    });

    await logAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: 'admin.category_created',
      entityType: 'category',
      entityId: id,
      ipAddress: getClientIp(req),
      metadata: { name: data.name, slug },
    });

    return jsonOk({ id, slug, name: data.name }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
