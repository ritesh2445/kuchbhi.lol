import { runExpiryCleanup } from '../src/lib/expiry';
import { getDb } from '../src/db/client';

async function main() {
  const result = await runExpiryCleanup({ role: 'cli_cron' });
  console.log('Expiry cleanup complete:', result);
  getDb().close();
}

main().catch((err) => {
  console.error('Expiry cleanup failed:', err);
  process.exit(1);
});
