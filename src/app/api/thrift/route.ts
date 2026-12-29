import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { screenContentForSafety } from '@/lib/safety';
import { ApiError, assertCsrf, getClientIp, jsonError, jsonOk, jsonOkCached } from '@/lib/http';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/rate-limit';
import { newId } from '@/lib/ids';

const createProductSchema = z.object({
  brandName: z.string().trim().min(2, 'Enter your brand or shop name.').max(50),
  brandHandle: z.string().trim().max(32).optional().default(''),
  title: z.string().trim().min(3, 'Enter a product title (3+ chars).').max(90),
  description: z.string().trim().max(240).optional().default(''),
  priceLabel: z.string().trim().min(1, 'Enter a price (e.g. ₹799 or $24).').max(24),
  category: z
    .enum(['Streetwear', 'Thrift Vintage', 'Sneakers', 'Accessories', 'Tech & Desk', 'Art & Zines'])
    .default('Streetwear'),
  imageUrl: z
    .string()
    .trim()
    .max(600)
    .refine(
      (u) => !u || u.startsWith('https://') || u.startsWith('http://') || u.startsWith('/api/uploads/'),
      'Enter a valid image URL.'
    )
    .optional()
    .or(z.literal('')),
  buyUrl: z
    .string()
    .trim()
    .url('Enter a valid https:// Buy Now link to your store or Instagram.')
    .refine((u) => u.startsWith('https://') || u.startsWith('http://'), 'Only http/https links allowed.'),
  isFeatured: z.boolean().optional().default(false),
});

const trackClickSchema = z.object({
  id: z.string().min(1),
});

const DEMO_THRIFT_PRODUCTS = [
  {
    id: 'thf_demo_1',
    brandName: 'Kaos Vintage Club',
    brandHandle: '@kaosvintage',
    title: 'Washed 90s Oversized Acid-Wash Graphic Tee',
    description: '1-of-1 heavyweight cotton thrift pull. Boxy drop-shoulder fit, distressed hem.',
    priceLabel: '₹899 / $19',
    category: 'Thrift Vintage',
    buyUrl: 'https://ajeeb.lol/sponsor',
    isFeatured: 1,
    clicks: 48,
  },
  {
    id: 'thf_demo_2',
    brandName: 'Bandra Cyberwear',
    brandHandle: '@bandracyber',
    title: 'Y2K Chrome Wraparound Speed Shades',
    description: 'Mirror-finish rave & street shades built for reels, festivals, and 2AM drives.',
    priceLabel: '₹649 / $14',
    category: 'Accessories',
    buyUrl: 'https://ajeeb.lol/sponsor',
    isFeatured: 1,
    clicks: 37,
  },
  {
    id: 'thf_demo_3',
    brandName: 'Pixel Zine Press',
    brandHandle: '@pixelzine',
    title: 'Unhinged Laptop Sticker Mega-Pack (25 pcs)',
    description: 'Waterproof holographic vinyl stickers for MacBooks, water bottles, and skate decks.',
    priceLabel: '₹349 / $8',
    category: 'Art & Zines',
    buyUrl: 'https://ajeeb.lol/sponsor',
    isFeatured: 0,
    clicks: 29,
  },
  {
    id: 'thf_demo_4',
    brandName: 'ZeroSleep Studio',
    brandHandle: '@zerosleep_in',
    title: 'Custom Mechanical Keycap Set — Neon Acid',
    description: 'PBT dye-sub keycaps in signature black & neon acid colorway. Fits 60%–100% boards.',
    priceLabel: '₹1,499 / $29',
    category: 'Tech & Desk',
    buyUrl: 'https://ajeeb.lol/sponsor',
    isFeatured: 0,
    clicks: 22,
  },
];

async function ensureDemoThrift() {
  const db = getDb();
  const cnt = await db.execute({ sql: `SELECT COUNT(*) AS c FROM thrift_products`, args: [] });
  if (Number(cnt.rows[0]?.c ?? 0) > 0) return;
  const now = Date.now();
  for (let i = 0; i < DEMO_THRIFT_PRODUCTS.length; i++) {
    const p = DEMO_THRIFT_PRODUCTS[i]!;
    await db.execute({
      sql: `INSERT OR IGNORE INTO thrift_products
            (id, user_id, brand_name, brand_handle, title, description, price_label, category, image_url, buy_url, is_featured, clicks_count, status, created_at)
            VALUES (?, NULL, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, 'active', ?)`,
      args: [
        p.id,
        p.brandName,
        p.brandHandle,
        p.title,
        p.description,
        p.priceLabel,
        p.category,
        p.buyUrl,
        p.isFeatured,
        p.clicks,
        new Date(now - i * 3600_000).toISOString(),
      ],
    });
  }
}

export async function GET(req: NextRequest) {
  try {
    await ensureMigrated();
    await ensureDemoThrift();
    const db = getDb();
    const category = req.nextUrl.searchParams.get('category') || 'All';

    const args: string[] = [];
    let where = `status = 'active'`;
    if (category && category !== 'All') {
      where += ` AND category = ?`;
      args.push(category);
    }

    const res = await db.execute({
      sql: `SELECT * FROM thrift_products WHERE ${where} ORDER BY is_featured DESC, created_at DESC LIMIT 60`,
      args,
    });

    return jsonOkCached(
      {
        products: res.rows.map((r) => ({
          id: String(r.id),
          brandName: String(r.brand_name),
          brandHandle: String(r.brand_handle ?? ''),
          title: String(r.title),
          description: String(r.description ?? ''),
          priceLabel: String(r.price_label),
          category: String(r.category),
          imageUrl: r.image_url ? String(r.image_url) : null,
          buyUrl: String(r.buy_url),
          isFeatured: Number(r.is_featured ?? 0) === 1,
          clicksCount: Number(r.clicks_count ?? 0),
          createdAt: String(r.created_at),
        })),
      },
      15,
      60
    );
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertCsrf(req);
    enforceRateLimit(`thrift:${getClientIp(req)}`, RATE_LIMITS.message);
    const data = createProductSchema.parse(await req.json());

    const safety = screenContentForSafety(`${data.brandName} ${data.title} ${data.description}`);
    if (!safety.allowed) {
      throw new ApiError(400, 'POLICY_VIOLATION', 'Listing violates Ajeeb safety & brand guidelines.');
    }

    await ensureMigrated();
    const db = getDb();
    const user = await getCurrentUser();
    const id = newId('thf');
    const nowIso = new Date().toISOString();
    const handle = data.brandHandle
      ? data.brandHandle.startsWith('@')
        ? data.brandHandle
        : `@${data.brandHandle}`
      : '';

    await db.execute({
      sql: `INSERT INTO thrift_products
            (id, user_id, brand_name, brand_handle, title, description, price_label, category, image_url, buy_url, is_featured, clicks_count, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'active', ?)`,
      args: [
        id,
        user?.id ?? null,
        data.brandName,
        handle,
        data.title,
        data.description,
        data.priceLabel,
        data.category,
        data.imageUrl?.trim() || null,
        data.buyUrl,
        data.isFeatured ? 1 : 0,
        nowIso,
      ],
    });

    return jsonOk(
      {
        id,
        brandName: data.brandName,
        brandHandle: handle,
        title: data.title,
        description: data.description,
        priceLabel: data.priceLabel,
        category: data.category,
        imageUrl: data.imageUrl?.trim() || null,
        buyUrl: data.buyUrl,
        isFeatured: data.isFeatured,
        clicksCount: 0,
        createdAt: nowIso,
      },
      201
    );
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    assertCsrf(req);
    const data = trackClickSchema.parse(await req.json());
    await ensureMigrated();
    const db = getDb();
    await db.execute({
      sql: `UPDATE thrift_products SET clicks_count = clicks_count + 1 WHERE id = ?`,
      args: [data.id],
    });
    return jsonOk({ tracked: true });
  } catch (err) {
    return jsonError(err);
  }
}
