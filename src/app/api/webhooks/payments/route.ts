import { NextRequest } from 'next/server';
import {
  type PaymentProviderName,
  processVerifiedPaymentWebhook,
  verifyWebhookSignature,
} from '@/lib/payments';
import { ApiError, jsonError, jsonOk } from '@/lib/http';

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const providerHeader = (req.headers.get('x-kuchbhi-provider') || req.nextUrl.searchParams.get('provider') || 'mock').toLowerCase();
    const provider: PaymentProviderName =
      providerHeader === 'razorpay' ? 'razorpay' : providerHeader === 'stripe' ? 'stripe' : 'mock';

    const signatureHeader =
      provider === 'razorpay'
        ? req.headers.get('x-razorpay-signature')
        : provider === 'stripe'
        ? req.headers.get('stripe-signature')
        : req.headers.get('x-kuchbhi-signature');

    const verified = verifyWebhookSignature(provider, rawBody, signatureHeader);
    if (!verified) {
      throw new ApiError(401, 'INVALID_SIGNATURE', 'Webhook signature verification failed.');
    }

    const body = JSON.parse(rawBody) as {
      id?: string;
      event?: string;
      type?: string;
      orderId?: string;
      paymentId?: string;
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string } };
      };
      data?: { object?: { id?: string } };
    };

    const rawEvent = String(body.type || body.event || '');
    let eventType: 'payment.captured' | 'payment.failed' | 'payment.refunded' | 'payment.authorized' | null = null;
    if (['payment.captured', 'payment_intent.succeeded'].includes(rawEvent)) eventType = 'payment.captured';
    if (['payment.authorized'].includes(rawEvent)) eventType = 'payment.authorized';
    if (['payment.failed', 'payment_intent.payment_failed'].includes(rawEvent)) eventType = 'payment.failed';
    if (['payment.refunded', 'refund.processed', 'charge.refunded'].includes(rawEvent)) eventType = 'payment.refunded';

    if (!eventType) {
      return jsonOk({ ignored: true, rawEvent });
    }

    const providerOrderId =
      body.orderId || body.payload?.payment?.entity?.order_id || body.data?.object?.id || '';
    const providerPaymentId =
      body.paymentId || body.payload?.payment?.entity?.id || body.data?.object?.id || null;
    const providerEventId = body.id || `${provider}_${rawEvent}_${providerOrderId}`;

    const result = await processVerifiedPaymentWebhook({
      provider,
      providerEventId,
      eventType,
      providerOrderId,
      providerPaymentId,
      signatureVerified: true,
      rawPayload: rawBody,
    });

    return jsonOk(result);
  } catch (err) {
    return jsonError(err);
  }
}
