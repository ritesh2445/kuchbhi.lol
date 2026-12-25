import { listCategories } from '@/lib/tasks';
import { jsonError, jsonOk } from '@/lib/http';

export async function GET() {
  try {
    const categories = await listCategories(false);
    return jsonOk({ categories });
  } catch (err) {
    return jsonError(err);
  }
}
