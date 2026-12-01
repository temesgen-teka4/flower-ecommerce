import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface ChapaWebhookPayload {
  event?: string;
  status?: string;
  tx_ref?: string;
  trx_ref?: string;
  reference?: string;
  chapa_ref?: string;
  amount?: string | number;
  currency?: string;
  data?: {
    status?: string;
    tx_ref?: string;
    reference?: string;
    amount?: string | number;
    currency?: string;
  };
}

function verifyChapaSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const secret = process.env.CHAPA_WEBHOOK_SECRET;
  if (!secret) {
    // Allow when webhook secret is not configured in local/sandbox environments
    return true;
  }
  if (!signatureHeader) return false;

  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');

  const cleanSig = signatureHeader.trim();
  const sigBuf = Buffer.from(cleanSig, 'utf8');
  const expBuf = Buffer.from(expectedHex, 'utf8');

  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const sigHeader =
    request.headers.get('x-chapa-signature') ??
    request.headers.get('chapa-signature');

  if (!verifyChapaSignature(rawBody, sigHeader)) {
    return NextResponse.json(
      { ok: false, message: 'Invalid webhook signature.' },
      { status: 401 }
    );
  }

  let payload: ChapaWebhookPayload | null = null;
  try {
    payload = JSON.parse(rawBody) as ChapaWebhookPayload;
  } catch {
    return NextResponse.json(
      { ok: false, message: 'Invalid JSON webhook body.' },
      { status: 400 }
    );
  }

  const txRef = (
    payload?.tx_ref ??
    payload?.trx_ref ??
    payload?.data?.tx_ref ??
    ''
  ).trim();

  const chapaRef =
    (
      payload?.reference ??
      payload?.chapa_ref ??
      payload?.data?.reference ??
      ''
    ).trim() || null;

  const rawStatus = String(
    payload?.data?.status ?? payload?.status ?? payload?.event ?? ''
  )
    .trim()
    .toLowerCase();

  if (!txRef) {
    return NextResponse.json(
      { ok: false, message: 'Missing tx_ref in Chapa payload.' },
      { status: 400 }
    );
  }

  const isSuccess =
    rawStatus === 'success' ||
    rawStatus === 'successful' ||
    rawStatus === 'completed' ||
    rawStatus === 'charge.success';

  try {
    const result = await prisma.$transaction(async (tx) => {
      const lockedOrders = await tx.$queryRaw<
        Array<{
          id: string;
          orderNumber: string;
          status: string;
          slotId: string;
          chapaRef: string | null;
          paidAt: Date | null;
        }>
      >`
        SELECT "id", "orderNumber", "status", "slotId", "chapaRef", "paidAt"
        FROM "Order"
        WHERE "txRef" = ${txRef}
        FOR UPDATE
      `;

      const order = lockedOrders[0];
      if (!order) {
        return { found: false as const };
      }

      // Already confirmed or further along in fulfillment: idempotent no-op
      if (
        order.status === 'CONFIRMED' ||
        order.status === 'PREPARING' ||
        order.status === 'OUT_FOR_DELIVERY' ||
        order.status === 'DELIVERED'
      ) {
        if (chapaRef && !order.chapaRef) {
          await tx.order.update({
            where: { id: order.id },
            data: { chapaRef },
          });
        }
        return {
          found: true as const,
          idempotent: true,
          orderNumber: order.orderNumber,
          status: order.status,
        };
      }

      if (!isSuccess) {
        return {
          found: true as const,
          idempotent: true,
          orderNumber: order.orderNumber,
          status: order.status,
        };
      }

      // If the soft hold had expired before payment cleared, re-claim slot & stems if available
      if (order.status === 'EXPIRED') {
        const lockedSlots = await tx.$queryRaw<
          Array<{ id: string; maxCapacity: number; bookedCount: number; isPaused: boolean }>
        >`
          SELECT "id", "maxCapacity", "bookedCount", "isPaused"
          FROM "DeliverySlot"
          WHERE "id" = ${order.slotId}
          FOR UPDATE
        `;
        const slot = lockedSlots[0];
        if (slot && !slot.isPaused && slot.bookedCount < slot.maxCapacity) {
          await tx.deliverySlot.update({
            where: { id: slot.id },
            data: { bookedCount: { increment: 1 } },
          });

          const heldRows = await tx.orderStemReservation.findMany({
            where: { orderId: order.id, released: true },
          });

          for (const row of heldRows) {
            await tx.stemBatch.update({
              where: { id: row.stemBatchId },
              data: {
                availableStems: { decrement: row.stemsHeld },
                reservedStems: { increment: row.stemsHeld },
              },
            });
            await tx.orderStemReservation.update({
              where: { id: row.id },
              data: { released: false },
            });
          }
        }
      }

      const paidAt = order.paidAt ?? new Date();
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: 'CONFIRMED',
          paidAt,
          chapaRef: chapaRef ?? order.chapaRef,
        },
      });

      return {
        found: true as const,
        idempotent: false,
        orderNumber: order.orderNumber,
        status: 'CONFIRMED',
      };
    });

    if (!result.found) {
      return NextResponse.json(
        { ok: false, message: `No order found for tx_ref ${txRef}.` },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        txRef,
        orderNumber: result.orderNumber,
        status: result.status,
        idempotent: result.idempotent,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'Failed to process Chapa webhook.',
      },
      { status: 500 }
    );
  }
}