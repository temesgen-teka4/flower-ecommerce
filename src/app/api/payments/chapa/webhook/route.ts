import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { dispatchOrderNotification } from '@/lib/notifications';

const CHAPA_VERIFY_BASE = 'https://api.chapa.co/v1/transaction/verify';

const CONFIRMED_OR_LATER_STATUSES = new Set([
  'CONFIRMED',
  'IN_PREP',
  'READY_FOR_DISPATCH',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
]);

interface WebhookPayload {
  tx_ref?: string;
  trx_ref?: string;
  reference?: string;
  status?: string;
  event?: string;
  meta?: {
    orderId?: string;
  };
  data?: {
    tx_ref?: string;
    status?: string;
    reference?: string;
  };
}

interface OrderRecordForWebhook {
  id: string;
  orderNumber?: string | null;
  status?: string | null;
  paymentTxRef?: string | null;
  buyerName?: string | null;
  senderName?: string | null;
  buyerEmail?: string | null;
  buyerPhone?: string | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
  zoneName?: string | null;
  deliveryZone?: { name?: string | null } | null;
  deliverySlotLabel?: string | null;
  timeSlotLabel?: string | null;
  totalCents?: number | null;
  isAnonymousGift?: boolean | null;
}

function verifyWebhookSignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = process.env.CHAPA_WEBHOOK_SECRET?.trim();
  if (!secret) {
    // Allow verification via Chapa /verify endpoint when webhook secret is not configured
    return true;
  }
  if (!signatureHeader) return false;

  const expectedHex = createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');

  const normalizedSig = signatureHeader.trim().replace(/^sha256=/i, '');
  const a = Buffer.from(expectedHex, 'utf8');
  const b = Buffer.from(normalizedSig, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

async function verifyTransactionWithChapa(txRef: string): Promise<{
  verifiedSuccess: boolean;
  reference?: string;
}> {
  const secretKey = process.env.CHAPA_SECRET_KEY?.trim();
  if (!secretKey) {
    // Local testing mode without live Chapa credentials
    return { verifiedSuccess: true, reference: `LOCAL-${txRef}` };
  }

  const res = await fetch(`${CHAPA_VERIFY_BASE}/${encodeURIComponent(txRef)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${secretKey}`,
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    return { verifiedSuccess: false };
  }

  const json = (await res.json().catch(() => null)) as {
    status?: string;
    data?: {
      status?: string;
      reference?: string;
      tx_ref?: string;
    };
  } | null;

  const topSuccess = json?.status === 'success';
  const txSuccess = (json?.data?.status ?? '').toLowerCase() === 'success';

  return {
    verifiedSuccess: Boolean(topSuccess && txSuccess),
    reference: json?.data?.reference,
  };
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const rawBody = await req.text();
    const sigHeader =
      req.headers.get('x-chapa-signature') ??
      req.headers.get('chapa-signature');

    if (!verifyWebhookSignature(rawBody, sigHeader)) {
      return NextResponse.json(
        { message: 'Invalid webhook signature.' },
        { status: 401 }
      );
    }

    const payload = (rawBody ? JSON.parse(rawBody) : null) as WebhookPayload | null;
    const txRef =
      payload?.tx_ref?.trim() ||
      payload?.data?.tx_ref?.trim() ||
      payload?.trx_ref?.trim() ||
      payload?.reference?.trim() ||
      '';

    if (!txRef) {
      return NextResponse.json(
        { message: 'Missing tx_ref in Chapa webhook payload.' },
        { status: 400 }
      );
    }

    const incomingStatus = (
      payload?.status ??
      payload?.data?.status ??
      ''
    ).toLowerCase();

    if (
      incomingStatus &&
      !['success', 'paid', 'completed', 'charge.success'].includes(incomingStatus)
    ) {
      return NextResponse.json({
        received: true,
        txRef,
        status: incomingStatus,
        confirmed: false,
      });
    }

    const verification = await verifyTransactionWithChapa(txRef);
    if (!verification.verifiedSuccess) {
      return NextResponse.json(
        { message: 'Chapa transaction verification did not succeed.' },
        { status: 400 }
      );
    }

    const db = prisma as unknown as {
      order?: {
        findFirst?: (args: Record<string, unknown>) => Promise<OrderRecordForWebhook | null>;
        update?: (args: Record<string, unknown>) => Promise<{
          id: string;
          status: string;
        }>;
      };
    };

    const order =
      typeof db.order?.findFirst === 'function'
        ? await db.order.findFirst({
            where: { paymentTxRef: txRef },
            include: { deliveryZone: true },
          })
        : null;

    if (!order) {
      return NextResponse.json({
        received: true,
        txRef,
        idempotent: true,
        message: 'No matching order found for tx_ref.',
      });
    }

    const currentStatus = (order.status ?? '').toUpperCase();

    // Idempotency guard: if already CONFIRMED or further in fulfillment, do not regress or duplicate side effects
    if (CONFIRMED_OR_LATER_STATUSES.has(currentStatus)) {
      return NextResponse.json({
        received: true,
        idempotent: true,
        orderId: order.id,
        orderNumber: order.orderNumber ?? null,
        status: currentStatus,
      });
    }

    if (typeof db.order?.update === 'function') {
      await db.order.update({
        where: { id: order.id },
        data: {
          status: 'CONFIRMED',
          paidAt: new Date(),
          paymentReference: verification.reference ?? txRef,
        },
      });
    }

    await dispatchOrderNotification({
      event: 'CONFIRMED',
      orderId: order.id,
      orderNumber: order.orderNumber ?? null,
      buyerName: order.buyerName ?? order.senderName ?? null,
      buyerEmail: order.buyerEmail ?? null,
      buyerPhone: order.buyerPhone ?? null,
      recipientName: order.recipientName ?? null,
      recipientPhone: order.recipientPhone ?? null,
      zoneName: order.zoneName ?? order.deliveryZone?.name ?? null,
      deliverySlotLabel: order.deliverySlotLabel ?? order.timeSlotLabel ?? null,
      totalCents: order.totalCents ?? null,
      isAnonymousGift: order.isAnonymousGift ?? null,
    });

    return NextResponse.json({
      received: true,
      idempotent: false,
      orderId: order.id,
      orderNumber: order.orderNumber ?? null,
      status: 'CONFIRMED',
    });
  } catch (err) {
    console.error('[POST /api/payments/chapa/webhook] Error:', err);
    return NextResponse.json(
      { message: 'Error processing Chapa webhook event.' },
      { status: 500 }
    );
  }
}