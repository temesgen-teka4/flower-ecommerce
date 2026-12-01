import { NextResponse } from 'next/server';
import type { HandoffRule, PaymentProvider } from '@prisma/client';
import { validateCheckoutForm } from '@/lib/validation';
import {
  createFlowerOrder,
  OrderDomainError,
  type CreateFlowerOrderItemInput,
} from '@/lib/services/createFlowerOrder';
import { initiateChapaPayment } from '@/lib/payments/chapa';

const VALID_HANDOFF_RULES = new Set<HandoffRule>([
  'HAND_TO_RECIPIENT',
  'LEAVE_AT_DOOR',
  'CALL_ON_ARRIVAL',
]);

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const rawItems = Array.isArray(body.items) ? body.items : [];
    const items: CreateFlowerOrderItemInput[] = rawItems.map(
      (item: Record<string, unknown>) => ({
        bouquetId: String(item.bouquetId ?? '').trim(),
        tierId: String(item.tierId ?? '').trim(),
        quantity:
          typeof item.quantity === 'number' && Number.isFinite(item.quantity)
            ? Math.min(25, Math.max(1, Math.floor(item.quantity)))
            : 1,
        addOnIds: Array.isArray(item.addOnIds)
          ? item.addOnIds
              .map((id) => String(id).trim())
              .filter((id) => id.length > 0)
          : Array.isArray(item.addOns)
            ? item.addOns
                .map((a: Record<string, unknown>) => String(a?.id ?? '').trim())
                .filter((id) => id.length > 0)
            : [],
      })
    );

    const zoneId = typeof body.zoneId === 'string' ? body.zoneId.trim() : '';
    const slotId = typeof body.slotId === 'string' ? body.slotId.trim() : '';

    const senderName = String(body.sender?.name ?? '').trim();
    const senderEmail = String(body.sender?.email ?? '').trim();
    const senderPhone = String(body.sender?.phone ?? '').trim();
    const isAnonymous = Boolean(body.sender?.isAnonymous);

    const recipientName = String(body.recipient?.name ?? '').trim();
    const recipientPhone = String(body.recipient?.phone ?? '').trim();
    const deliveryAddress = String(body.recipient?.address ?? '').trim();
    const landmark = String(body.recipient?.landmark ?? '').trim();
    const rawHandoff = String(
      body.recipient?.handoffRule ?? 'HAND_TO_RECIPIENT'
    ).trim() as HandoffRule;
    const handoffRule: HandoffRule = VALID_HANDOFF_RULES.has(rawHandoff)
      ? rawHandoff
      : 'HAND_TO_RECIPIENT';

    const giftMessage = String(body.giftMessage ?? '').trim();
    const substitutionConsent = Boolean(body.substitutionConsent);
    const paymentProvider: PaymentProvider =
      body.paymentProvider === 'STRIPE' ? 'STRIPE' : 'CHAPA';

    const check = validateCheckoutForm(
      {
        senderName,
        senderEmail,
        senderPhone,
        isAnonymous,
        recipientName,
        recipientPhone,
        deliveryAddress,
        landmark,
        handoffRule,
        giftMessage,
        substitutionConsent,
        zoneId,
        slotId,
      },
      items.length > 0
    );

    if (!check.valid) {
      return NextResponse.json(
        {
          message: 'Please correct the highlighted checkout fields.',
          errors: check.errors,
        },
        { status: 400 }
      );
    }

    if (!process.env.DATABASE_URL) {
      const orderNumber = `PS-${Math.floor(100000 + Math.random() * 900000)}`;
      const txRef = `${orderNumber}-${Date.now()}`;
      return NextResponse.json(
        {
          orderNumber,
          txRef,
          status: 'PENDING_PAYMENT',
          holdExpiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
          totalCents: 0,
          demoMode: true,
          checkoutUrl: undefined,
        },
        { status: 201 }
      );
    }

    const order = await createFlowerOrder({
      items,
      zoneId,
      slotId,
      sender: {
        name: senderName,
        email: senderEmail || undefined,
        phone: senderPhone || undefined,
        isAnonymous,
      },
      recipient: {
        name: recipientName,
        phone: recipientPhone,
        address: deliveryAddress,
        landmark: landmark || undefined,
        handoffRule,
      },
      giftMessage,
      substitutionConsent,
      paymentProvider,
    });

    if (paymentProvider === 'CHAPA') {
      const origin =
        process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;

      const chapaInit = await initiateChapaPayment({
        txRef: order.txRef,
        amountCents: order.totalCents,
        currency: order.currency,
        email: senderEmail || undefined,
        firstName: isAnonymous ? 'Flower Gifter' : senderName,
        phoneNumber: senderPhone || undefined,
        returnUrl: `${origin}/orders/${encodeURIComponent(order.orderNumber)}?tx_ref=${encodeURIComponent(order.txRef)}`,
        callbackUrl: `${origin}/api/webhooks/chapa`,
        title: 'Petals & Stem',
        description: `Order ${order.orderNumber} for ${recipientName} (${order.zone.name})`,
      });

      return NextResponse.json(
        {
          orderNumber: order.orderNumber,
          txRef: order.txRef,
          status: order.status,
          holdExpiresAt: order.holdExpiresAt.toISOString(),
          totalCents: order.totalCents,
          checkoutUrl: chapaInit.checkoutUrl,
        },
        { status: 201 }
      );
    }

    return NextResponse.json(
      {
        orderNumber: order.orderNumber,
        txRef: order.txRef,
        status: order.status,
        holdExpiresAt: order.holdExpiresAt.toISOString(),
        totalCents: order.totalCents,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof OrderDomainError) {
      return NextResponse.json(
        { message: err.message, code: err.code },
        { status: err.status }
      );
    }

    return NextResponse.json(
      {
        message:
          err instanceof Error
            ? err.message
            : 'Unable to create order and initiate payment.',
      },
      { status: 500 }
    );
  }
}