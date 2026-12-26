'use client';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (res: unknown) => void) => void;
    };
  }
}

let scriptPromise: Promise<boolean> | null = null;

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.async = true;
      s.onload = () => resolve(Boolean(window.Razorpay));
      s.onerror = () => resolve(false);
      document.body.appendChild(s);
    });
  }
  return scriptPromise;
}

export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export async function openRazorpayCheckout(opts: {
  keyId: string;
  orderId: string;
  amountMinor: number;
  currency: string;
  name?: string;
  description: string;
  onSuccess: (payload: RazorpaySuccessPayload) => Promise<void> | void;
  onFailure?: (message: string) => void;
}): Promise<void> {
  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    opts.onFailure?.('Could not load Razorpay Checkout. Check your connection.');
    return;
  }

  const rzp = new window.Razorpay({
    key: opts.keyId,
    amount: opts.amountMinor,
    currency: opts.currency,
    name: opts.name || 'Ajeeb.lol',
    description: opts.description,
    order_id: opts.orderId,
    theme: { color: '#C8FF00' },
    handler: (response: RazorpaySuccessPayload) => {
      void opts.onSuccess(response);
    },
    modal: {
      ondismiss: () => {
        opts.onFailure?.('Payment window closed before completion.');
      },
    },
  });

  rzp.on('payment.failed', () => {
    opts.onFailure?.('Payment failed or was declined by your bank.');
  });

  rzp.open();
}
