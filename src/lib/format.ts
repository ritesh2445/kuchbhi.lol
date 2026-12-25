export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

const CURRENCY_LOCALE: Record<CurrencyCode, string> = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'en-IE',
  GBP: 'en-GB',
};

export function formatMoney(amountMinor: number, currency: string = 'INR'): string {
  const code = (['INR', 'USD', 'EUR', 'GBP'].includes(currency) ? currency : 'INR') as CurrencyCode;
  const major = amountMinor / 100;
  return new Intl.NumberFormat(CURRENCY_LOCALE[code], {
    style: 'currency',
    currency: code,
    maximumFractionDigits: major % 1 === 0 ? 0 : 2,
  }).format(major);
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const diffMs = Date.now() - new Date(iso).getTime();
  const absSec = Math.floor(Math.abs(diffMs) / 1000);
  if (absSec < 60) return diffMs >= 0 ? 'just now' : 'in moments';
  const min = Math.floor(absSec / 60);
  if (min < 60) return diffMs >= 0 ? `${min}m ago` : `in ${min}m`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return diffMs >= 0 ? `${hrs}h ago` : `in ${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return diffMs >= 0 ? `${days}d ago` : `in ${days}d`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatTimeLeft(expiresAtIso: string | null | undefined): {
  label: string;
  urgent: boolean;
  expired: boolean;
} {
  if (!expiresAtIso) return { label: 'No expiry', urgent: false, expired: false };
  const ms = new Date(expiresAtIso).getTime() - Date.now();
  if (ms <= 0) return { label: 'Expired', urgent: false, expired: true };
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days >= 1) {
    return { label: `${days}d ${hours}h left`, urgent: days <= 1, expired: false };
  }
  if (hours >= 1) {
    return { label: `${hours}h ${minutes}m left`, urgent: true, expired: false };
  }
  return { label: `${Math.max(1, minutes)}m left`, urgent: true, expired: false };
}

export function parseJsonArray<T = string>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function parseJsonObject<T extends Record<string, unknown>>(
  raw: string | null | undefined,
  fallback: T
): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Picks crisp readable text (#0f0f0f or #ffffff) for any dynamic hex background color.
 * Uses WCAG relative luminance so dark/saturated badges (e.g. violet, berry, coral) stay legible.
 */
export function getContrastTextColor(hex: string | null | undefined): '#0f0f0f' | '#ffffff' {
  if (!hex) return '#0f0f0f';
  const cleaned = hex.trim().replace('#', '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return '#0f0f0f';
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum < 0.38 ? '#ffffff' : '#0f0f0f';
}
