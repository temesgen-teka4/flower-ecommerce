import { NextRequest, NextResponse } from 'next/server';
import type { OrderStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';

interface UpdateOrderStatusBody {
  status?: unknown;
  riderName?: unknown;
  riderPhone?: unknown;
}

const VALID_STATUSES = new Set<OrderStatus>([
  'PENDING_PAYMENT',
  'CONFIRMED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
]);

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'OUT_FOR_DELIVERY', 'CANCELLED'],
  PREPARING: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'PREPARING'],
  DELIVERED: [],
  CANCELLED: [],
  EXPIRED: ['CONFIRMED', 'CANCELLED'],
};

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const { orderNumber: rawOrderNumber } = await context.params;
    const normalizedOrderNumber = decodeURIComponent(rawOrderNumber ?? '')
      .trim()
      .toUpperCase();

    if (!normalizedOrderNumber || normalizedOrderNumber.length > 40) {
      return NextResponse.json(
        { message: 'Invalid order number.' },
        { status: 400 }
      );
    }

    let body: UpdateOrderStatusBody | null = null;
    try {
      body = (await request.json()) as UpdateOrderStatusBody;
    } catch {
      return NextResponse.json(
        { message: 'Malformed JSON body in status update request.' },
        { status: 400 }
      );
    }

    const nextStatusRaw =
      typeof body?.status === 'string' ? body.status.trim().toUpperCase() : '';

    if (nextStatusRaw && !VALID_STATUSES.has(nextStatusRaw as OrderStatus)) {
      return NextResponse.json(
        { message: `Unsupported order status: ${nextStatusRaw}` },
        { status: 400 }
      );
    }

    const riderName =
      typeof body?.riderName === 'string' ? body.riderName.trim() : undefined;
    const riderPhone =
      typeof body?.riderPhone === 'string' ? body.riderPhone.trim() : undefined;

    if (riderName !== undefined && riderName.length > 100) {
      return NextResponse.json(
        { message: 'Rider name must be 100 characters or fewer.' },
        { status: 400 }
      );
    }

    if (riderPhone !== undefined && riderPhone.length > 30) {
      return NextResponse.json(
        { message: 'Rider phone must be 30 characters or fewer.' },
        { status: 400 }
      );
    }

    const existing = await prisma.order.findFirst({
      where: {
        orderNumber: {
          equals: normalizedOrderNumber,
          mode: 'insensitive',
        },
      },
      include: {
        stemReservations: {
          where: { released: false },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { message: `Order ${normalizedOrderNumber} was not found.` },
        { status: 404 }
      );
    }

    const targetStatus: OrderStatus = nextStatusRaw
      ? (nextStatusRaw as OrderStatus)
      : existing.status;

    if (targetStatus !== existing.status) {
      const allowed = ALLOWED_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes(targetStatus)) {
        return NextResponse.json(
          {
            message: `Cannot transition order from ${existing.status} to ${targetStatus}.`,
          },
          { status: 409 }
        );
      }
    }

    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      // If cancelling an active or held order, release slot booking & unallocated stems
      if (targetStatus === 'CANCELLED' && existing.status !== 'CANCELLED') {
        if (existing.status !== 'EXPIRED') {
          await tx.deliverySlot.update({
            where: { id: existing.slotId },
            data: { bookedCount: { decrement: 1 } },
          });
        }

        for (const res of existing.stemReservations) {
          await tx.stemBatch.update({
            where: { id: res.stemBatchId },
            data: {
              availableStems: { increment: res.stemsHeld },
              reservedStems: { decrement: res.stemsHeld },
            },
          });
          await tx.orderStemReservation.update({
            where: { id: res.id },
            data: { released: true },
          });
        }
      }

      if (targetStatus === 'DELIVERED') {
        await tx.orderStemReservation.updateMany({
          where: { orderId: existing.id, released: false },
          data: { released: true },
        });
      }

      const data: {
        status: OrderStatus;
        riderName?: string | null;
        riderPhone?: string | null;
        paidAt?: Date;
        dispatchedAt?: Date;
        deliveredAt?: Date;
      } = {
        status: targetStatus,
      };

      if (riderName !== undefined) {
        data.riderName = riderName.length > 0 ? riderName : null;
      }
      if (riderPhone !== undefined) {
        data.riderPhone = riderPhone.length > 0 ? riderPhone : null;
      }

      if (targetStatus === 'CONFIRMED' && !existing.paidAt) {
        data.paidAt = now;
      }
      if (targetStatus === 'OUT_FOR_DELIVERY' && !existing.dispatchedAt) {
        data.dispatchedAt = now;
      }
      if (targetStatus === 'DELIVERED' && !existing.deliveredAt) {
        data.deliveredAt = now;
      }

      return tx.order.update({
        where: { id: existing.id },
        data,
        include: {
          zone: { select: { code: true, name: true } },
          slot: { select: { id: true, deliveryDate: true, windowLabel: true } },
        },
      });
    });

    return NextResponse.json(
      {
        ok: true,
        order: {
          id: updated.id,
          orderNumber: updated.orderNumber,
          status: updated.status,
          riderName: updated.riderName,
          riderPhone: updated.riderPhone,
          tripToken: updated.tripToken,
          paidAt: updated.paidAt ? updated.paidAt.toISOString() : null,
          dispatchedAt: updated.dispatchedAt
            ? updated.dispatchedAt.toISOString()
            : null,
          deliveredAt: updated.deliveredAt
            ? updated.deliveredAt.toISOString()
            : null,
          zoneName: updated.zone.name,
          windowLabel: updated.slot.windowLabel,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error
            ? err.message
            : 'Unable to update order fulfillment status.',
      },
      { status: 500 }
    );
  }
}