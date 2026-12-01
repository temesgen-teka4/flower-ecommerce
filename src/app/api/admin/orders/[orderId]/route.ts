import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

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

async function updateOrderStatus(
  req: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  try {
    const resolvedParams = await Promise.resolve(context.params);
    const orderId = resolvedParams?.orderId?.trim();

    if (!orderId) {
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
        findUnique: (args: Record<string, unknown>) => Promise<{ id: string } | null>;
        update: (args: Record<string, unknown>) => Promise<{
          id: string;
          status: string;
          updatedAt?: Date | string;
        }>;
      };
    };

    const existing = await db.order.findUnique({
      where: { id: orderId },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { message: `Order "${orderId}" was not found.` },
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
      where: { id: orderId },
      data: {
        status: nextStatus,
        ...timestampPatch,
      },
      select: {
        id: true,
        status: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      order: {
        id: updated.id,
        status: updated.status,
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