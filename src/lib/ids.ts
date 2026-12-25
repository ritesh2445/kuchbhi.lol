export function newId(prefix?: string): string {
  const raw = globalThis.crypto.randomUUID();
  return prefix ? `${prefix}_${raw}` : raw;
}

export function cn(...inputs: Array<string | undefined | null | false>): string {
  return inputs.filter(Boolean).join(' ');
}

export function slugifyUsername(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 24);
}
