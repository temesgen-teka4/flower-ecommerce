import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { dispatchOrderNotification } from '@/lib/notifications';

const ALLOWED_STATUSES = new Set([
  'PENDING_PAYMENT',
  'CONFIRMED',
  'IN_PREP',
  'READY_FOR_DISPATCH',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
]);

interface RouteContext {
  params: Promise<{ orderId: string }> | { orderId: string };
}

interface OrderRecordForUpdate {
  id: string;
  orderNumber?: string | null;
  status?: string | null;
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
  deliveryProofUrl?: string | null;
}

async function updateOrderStatus(
  req: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  try {
    const resolvedParams = await Promise.resolve(context.params);
    const identifier = decodeURIComponent(resolvedParams?.orderId ?? '').trim();

    if (!identifier) {
      return NextResponse.json(
        { message: 'Order ID is required.' },
        { status: 400 }
      );
    }

    const body = (await req.json().catch(() => null)) as {
      status?: unknown;
    } | null;

    const nextStatus =
      typeof body?.status === 'string' ? body.status.trim().toUpperCase() : '';

    if (!nextStatus || !ALLOWED_STATUSES.has(nextStatus)) {
      return NextResponse.json(
        {
          message:
            'Invalid order status. Expected one of: PENDING_PAYMENT, CONFIRMED, IN_PREP, READY_FOR_DISPATCH, OUT_FOR_DELIVERY, DELIVERED, CANCELLED.',
        },
        { status: 400 }
      );
    }

    const db = prisma as unknown as {
      order: {
        findFirst: (args: Record<string, unknown>) => Promise<OrderRecordForUpdate | null>;
        update: (args: Record<string, unknown>) => Promise<OrderRecordForUpdate & {
          updatedAt?: Date | string;
        }>;
      };
    };

    const existing = await db.order.findFirst({
      where: {
        OR: [{ id: identifier }, { orderNumber: identifier }],
      },
      include: {
        deliveryZone: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { message: `Order "${identifier}" was not found.` },
        { status: 404 }
      );
    }

    const timestampPatch: Record<string, Date> = {};
    if (nextStatus === 'OUT_FOR_DELIVERY') {
      timestampPatch.dispatchedAt = new Date();
    } else if (nextStatus === 'DELIVERED') {
      timestampPatch.deliveredAt = new Date();
    }

    const updated = await db.order.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        ...timestampPatch,
      },
      include: {
        deliveryZone: true,
      },
    });

    if (nextStatus === 'OUT_FOR_DELIVERY' || nextStatus === 'DELIVERED') {
      await dispatchOrderNotification({
        event: nextStatus,
        orderId: updated.id,
        orderNumber: updated.orderNumber ?? existing.orderNumber ?? null,
        buyerName: updated.buyerName ?? updated.senderName ?? existing.buyerName ?? existing.senderName ?? null,
        buyerEmail: updated.buyerEmail ?? existing.buyerEmail ?? null,
        buyerPhone: updated.buyerPhone ?? existing.buyerPhone ?? null,
        recipientName: updated.recipientName ?? existing.recipientName ?? null,
        recipientPhone: updated.recipientPhone ?? existing.recipientPhone ?? null,
        zoneName: updated.zoneName ?? updated.deliveryZone?.name ?? existing.zoneName ?? existing.deliveryZone?.name ?? null,
        deliverySlotLabel: updated.deliverySlotLabel ?? updated.timeSlotLabel ?? existing.deliverySlotLabel ?? existing.timeSlotLabel ?? null,
        totalCents: updated.totalCents ?? existing.totalCents ?? null,
        isAnonymousGift: updated.isAnonymousGift ?? existing.isAnonymousGift ?? null,
        proofUrl: updated.deliveryProofUrl ?? existing.deliveryProofUrl ?? null,
      });
    }

    return NextResponse.json({
      order: {
        id: updated.id,
        orderNumber: updated.orderNumber ?? existing.orderNumber ?? null,
        status: updated.status ?? nextStatus,
        updatedAt: updated.updatedAt ?? new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error('[PATCH /api/admin/orders/[orderId]] Error:', err);
    return NextResponse.json(
      { message: 'Failed to update order fulfillment status.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  return updateOrderStatus(req, context);
}

export async function POST(
  req: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  return updateOrderStatus(req, context);
}