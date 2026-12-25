'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  detectCurrencyFromBrowser,
  type MultiCurrencyPrice,
  type SupportedCurrency,
} from '@/lib/geo';
import { formatMoney } from '@/lib/format';

const STORAGE_KEY = 'ajeeb_currency_v1';

interface CurrencyCtx {
  currency: SupportedCurrency;
  country: string | null;
  setCurrency: (c: SupportedCurrency) => void;
  amountFor: (prices: MultiCurrencyPrice) => number;
  formatPrice: (prices: MultiCurrencyPrice) => string;
}

const CurrencyContext = createContext<CurrencyCtx>({
  currency: 'USD',
  country: null,
  setCurrency: () => {},
  amountFor: (p) => p.USD,
  formatPrice: (p) => formatMoney(p.USD, 'USD'),
});

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<SupportedCurrency>('USD');
  const [country, setCountry] = useState<string | null>(null);

  useEffect(() => {
    // 1. Check user manual preference first
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as SupportedCurrency | null;
      if (saved && ['INR', 'USD', 'EUR', 'GBP'].includes(saved)) {
        setCurrencyState(saved);
        return;
      }
    } catch {
      // ignore
    }

    // 2. Ask Vercel/Cloudflare edge geo endpoint, fallback to browser timezone/locale
    fetch('/api/geo', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (j.ok && j.data?.currency) {
          setCountry(j.data.country || null);
          setCurrencyState(j.data.currency as SupportedCurrency);
        } else {
          setCurrencyState(detectCurrencyFromBrowser());
        }
      })
      .catch(() => {
        setCurrencyState(detectCurrencyFromBrowser());
      });
  }, []);

  const setCurrency = useCallback((c: SupportedCurrency) => {
    setCurrencyState(c);
    try {
      localStorage.setItem(STORAGE_KEY, c);
    } catch {
      // ignore
    }
  }, []);

  const amountFor = useCallback(
    (prices: MultiCurrencyPrice) => prices[currency] ?? prices.USD,
    [currency]
  );

  const formatPrice = useCallback(
    (prices: MultiCurrencyPrice) => formatMoney(prices[currency] ?? prices.USD, currency),
    [currency]
  );

  return (
    <CurrencyContext.Provider value={{ currency, country, setCurrency, amountFor, formatPrice }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
