import { migrateDatabase } from '../src/db/schema';
import { getDb, getDatabaseUrl } from '../src/db/client';

async function main() {
  console.log(`Migrating Turso/libSQL database at: ${getDatabaseUrl()}`);
  const db = getDb();
  await migrateDatabase(db);
  console.log('Migration complete.');
  db.close();
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
