export type SupportedCurrency = 'INR' | 'USD' | 'EUR' | 'GBP';

export interface MultiCurrencyPrice {
  INR: number; // paise
  USD: number; // cents
  EUR: number; // cents
  GBP: number; // pence
}

const EURO_COUNTRIES = new Set([
  'AT', 'BE', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE', 'IT',
  'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI', 'ES', 'HR',
]);

export function countryToCurrency(countryCode: string | null | undefined): SupportedCurrency {
  const code = (countryCode || '').trim().toUpperCase();
  if (code === 'IN') return 'INR';
  if (code === 'GB' || code === 'UK') return 'GBP';
  if (EURO_COUNTRIES.has(code)) return 'EUR';
  if (code) return 'USD';
  return 'USD';
}

export function detectCurrencyFromBrowser(): SupportedCurrency {
  if (typeof window === 'undefined') return 'USD';
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.includes('Kolkata') || tz.includes('Calcutta')) return 'INR';
    if (tz.includes('London')) return 'GBP';
    if (tz.startsWith('Europe/')) return 'EUR';
  } catch {
    // ignore
  }
  const lang = (navigator.language || '').toUpperCase();
  if (lang.endsWith('-IN')) return 'INR';
  if (lang.endsWith('-GB')) return 'GBP';
  return 'USD';
}

export const CURRENCY_META: Record<SupportedCurrency, { flag: string; label: string; symbol: string }> = {
  USD: { flag: '🇺🇸', label: 'USD', symbol: '$' },
  INR: { flag: '🇮🇳', label: 'INR', symbol: '₹' },
  EUR: { flag: '🇪🇺', label: 'EUR', symbol: '€' },
  GBP: { flag: '🇬🇧', label: 'GBP', symbol: '£' },
};
