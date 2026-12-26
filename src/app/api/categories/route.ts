import { listCategories } from '@/lib/tasks';
import { jsonError, jsonOkCached } from '@/lib/http';

export async function GET() {
  try {
    const categories = await listCategories(false);
    return jsonOkCached({ categories }, 300, 3600);
  } catch (err) {
    return jsonError(err);
  }
}
