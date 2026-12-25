import { createClient, type Client } from '@libsql/client';
import fs from 'node:fs';
import path from 'node:path';

let cachedClient: Client | null = null;
let cachedUrl: string | null = null;
let warnedEphemeral = false;

export function getDatabaseUrl(): string {
  if (process.env.TURSO_DATABASE_URL) {
    return process.env.TURSO_DATABASE_URL;
  }
  if (process.env.VERCEL) {
    if (!warnedEphemeral) {
      warnedEphemeral = true;
      console.warn(
        '[KuchBhi DB] TURSO_DATABASE_URL not set on Vercel — falling back to ephemeral /tmp/kuchbhi.db. Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN for persistent production storage.'
      );
    }
    return 'file:/tmp/kuchbhi.db';
  }
  return 'file:./data/kuchbhi.db';
}

export function getDb(): Client {
  const url = getDatabaseUrl();
  if (cachedClient && cachedUrl === url) {
    return cachedClient;
  }

  if (url.startsWith('file:')) {
    const filePath = url.replace(/^file:/, '');
    const resolved = path.isAbsolute(filePath)
      ? filePath
      : path.resolve(process.cwd(), filePath);
    const dir = path.dirname(resolved);
    fs.mkdirSync(dir, { recursive: true });
  }

  const client = createClient({
    url,
    authToken: process.env.TURSO_AUTH_TOKEN || undefined,
  });

  cachedClient = client;
  cachedUrl = url;
  return client;
}

export function resetDbClientForTests(): void {
  if (cachedClient) {
    cachedClient.close();
  }
  cachedClient = null;
  cachedUrl = null;
}

export async function ensureForeignKeys(client: Client = getDb()): Promise<void> {
  await client.execute('PRAGMA foreign_keys = ON;');
}
