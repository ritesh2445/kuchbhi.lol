import { NextRequest } from 'next/server';
import { countryToCurrency } from '@/lib/geo';
import { jsonOk } from '@/lib/http';

export async function GET(req: NextRequest) {
  const country =
    req.headers.get('x-vercel-ip-country') ||
    req.headers.get('cf-ipcountry') ||
    null;

  const currency = country ? countryToCurrency(country) : null;
  return jsonOk({
    country: country ? country.toUpperCase() : null,
    currency,
  });
}
