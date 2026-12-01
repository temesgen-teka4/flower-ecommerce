import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface RouteContext {
  params: Promise<{ tripToken: string }> | { tripToken: string };
}

interface RawRiderOrderItem {
  id: string;
  quantity?: number | null;
  bouquetName?: string | null;
  tierName?: string | null;
  stemCount?: number | null;
  bouquet?: { name?: string | null } | null;
  tier?: { tierName?: string | null; name?: string | null; stemCount?: number | null } | null;
}

interface RawRiderOrder {
  id: string;
  orderNumber?: string | null;
  deliveryDate?: string | Date | null;
  deliverySlotLabel?: string | null;
  timeSlotLabel?: string | null;
  zoneName?: string | null;
  deliveryZone?: { name?: string | null } | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
  landmarkNotes?: string | null;
  handoffRule?: string | null;
  status?: string | null;
  deliveryProofUrl?: string | null;
  deliveryNotes?: string | null;
  items?: RawRiderOrderItem[];
  orderItems?: RawRiderOrderItem[];
}

const VALID_RIDER_STATUSES = new Set([
  'OUT_FOR_DELIVERY',
  'DELIVERED',
]);

function formatDateText(value: string | Date | null | undefined): string {
  if (!value) return new Date().toISOString().slice(0, 10);
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
    return trimmed;
  }
  return Number.isNaN(value.getTime())
    ? new Date().toISOString().slice(0, 10)
    : value.toISOString().slice(0, 10);
}

function normalizeRiderOrder(record: RawRiderOrder, idx: number) {
  const rawItems = Array.isArray(record.items)
    ? record.items
    : Array.isArray(record.orderItems)
      ? record.orderItems
      : [];

  return {
    id: record.id,
    orderNumber:
      record.orderNumber ?? `ORD-${String(idx + 1001).padStart(4, '0')}`,
    deliveryDate: formatDateText(record.deliveryDate),
    deliverySlotLabel:
      record.deliverySlotLabel ??
      record.timeSlotLabel ??
      'Addis Ababa Delivery Window',
    zoneName:
      record.zoneName ?? record.deliveryZone?.name ?? 'Addis Ababa',
    recipientName: record.recipientName ?? 'Recipient',
    recipientPhone: record.recipientPhone ?? '',
    landmarkNotes: record.landmarkNotes ?? null,
    handoffRule: record.handoffRule ?? null,
    status: (record.status ?? 'READY_FOR_DISPATCH').toUpperCase(),
    deliveryProofUrl: record.deliveryProofUrl ?? null,
    deliveryNotes: record.deliveryNotes ?? null,
    items: rawItems.map((item, itemIdx) => ({
      id: item.id ?? `${record.id}-item-${itemIdx}`,
      bouquetName:
        item.bouquetName ?? item.bouquet?.name ?? 'Signature Bouquet',
      tierName:
        item.tierName ?? item.tier?.tierName ?? item.tier?.name ?? 'Standard',
      stemCount:
        typeof item.stemCount === 'number'
          ? item.stemCount
          : (item.tier?.stemCount ?? 12),
      quantity: typeof item.quantity === 'number' ? item.quantity : 1,
    })),
  };
}

async function loadTripOrders(tripToken: string): Promise<{
  riderName: string;
  tripCode: string;
  orders: ReturnType<typeof normalizeRiderOrder>[];
} | null> {
  const db = prisma as unknown as {
    riderTrip?: {
      findFirst?: (args: Record<string, unknown>) => Promise<{
        id?: string;
        token?: string;
        code?: string;
        riderName?: string | null;
        orders?: RawRiderOrder[];
      } | null>;
    };
    order?: {
      findMany?: (args: Record<string, unknown>) => Promise<RawRiderOrder[]>;
    };
  };

  if (typeof db.riderTrip?.findFirst === 'function') {
    const trip = await db.riderTrip.findFirst({
      where: {
        OR: [{ token: tripToken }, { code: tripToken }, { id: tripToken }],
      },
      include: {
        orders: {
          include: {
            items: true,
            deliveryZone: true,
          },
        },
      },
    });

    if (trip) {
      const tripOrders = Array.isArray(trip.orders)
        ? trip.orders.map((o, idx) => normalizeRiderOrder(o, idx))
        : [];
      return {
        riderName: trip.riderName ?? 'Addis Courier Rider',
        tripCode: trip.code ?? trip.token ?? tripToken,
        orders: tripOrders,
      };
    }
  }

  // Fallback: match orders linked by riderTripToken or matching order id/number
  if (typeof db.order?.findMany === 'function') {
    const matched = await db.order.findMany({
      where: {
        OR: [
          { riderTripToken: tripToken },
          { tripToken: tripToken },
          { id: tripToken },
          { orderNumber: tripToken },
        ],
      },
      include: {
        items: true,
        deliveryZone: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    if (matched.length > 0) {
      return {
        riderName: 'Addis Courier Rider',
        tripCode: tripToken,
        orders: matched.map((o, idx) => normalizeRiderOrder(o, idx)),
      };
    }

    // If token looks like a general dispatch code (e.g. "TODAY" or "DISPATCH"), load active dispatch orders
    if (['TODAY', 'DISPATCH', 'ACTIVE'].includes(tripToken.toUpperCase())) {
      const activeOrders = await db.order.findMany({
        where: {
          status: {
            in: ['READY_FOR_DISPATCH', 'OUT_FOR_DELIVERY'],
          },
        },
        include: {
          items: true,
          deliveryZone: true,
        },
        orderBy: { createdAt: 'asc' },
      });

      return {
        riderName: 'Addis Courier Rider',
        tripCode: tripToken,
        orders: activeOrders.map((o, idx) => normalizeRiderOrder(o, idx)),
      };
    }
  }

  return null;
}

export async function GET(
  _req: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  try {
    const resolvedParams = await Promise.resolve(context.params);
    const tripToken = decodeURIComponent(resolvedParams?.tripToken ?? '').trim();

    if (!tripToken) {
      return NextResponse.json(
        { message: 'Rider trip token is required.' },
        { status: 400 }
      );
    }

    const tripData = await loadTripOrders(tripToken);
    if (!tripData) {
      return NextResponse.json(
        { message: `No active rider trip found for token "${tripToken}".` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      tripToken,
      tripCode: tripData.tripCode,
      riderName: tripData.riderName,
      orders: tripData.orders,
    });
  } catch (err) {
    console.error('[GET /api/rider/[tripToken]] Error:', err);
    return NextResponse.json(
      { message: 'Failed to load rider trip orders.' },
      { status: 500 }
    );
  }
}

async function handleDropOffUpdate(
  req: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  try {
    const resolvedParams = await Promise.resolve(context.params);
    const tripToken = decodeURIComponent(resolvedParams?.tripToken ?? '').trim();

    if (!tripToken) {
      return NextResponse.json(
        { message: 'Rider trip token is required.' },
        { status: 400 }
      );
    }

    const body = (await req.json().catch(() => null)) as {
      orderId?: string;
      status?: string;
      proofUrl?: string;
      deliveryProofUrl?: string;
      notes?: string;
      deliveryNotes?: string;
    } | null;

    const orderId = body?.orderId?.trim() ?? '';
    const nextStatus = (body?.status ?? 'DELIVERED').trim().toUpperCase();

    if (!orderId) {
      return NextResponse.json(
        { message: 'orderId is required to log drop-off status.' },
        { status: 400 }
      );
    }

    if (!VALID_RIDER_STATUSES.has(nextStatus)) {
      return NextResponse.json(
        {
          message:
            'Rider status must be either OUT_FOR_DELIVERY or DELIVERED.',
        },
        { status: 400 }
      );
    }

    const proofUrl =
      body?.deliveryProofUrl?.trim() || body?.proofUrl?.trim() || null;
    const deliveryNotes =
      body?.deliveryNotes?.trim() || body?.notes?.trim() || null;

    const db = prisma as unknown as {
      order?: {
        findUnique?: (args: Record<string, unknown>) => Promise<{
          id: string;
          status?: string | null;
        } | null>;
        update?: (args: Record<string, unknown>) => Promise<{
          id: string;
          status: string;
          deliveryProofUrl?: string | null;
          deliveryNotes?: string | null;
          deliveredAt?: Date | string | null;
          dispatchedAt?: Date | string | null;
        }>;
      };
    };

    const existing =
      typeof db.order?.findUnique === 'function'
        ? await db.order.findUnique({ where: { id: orderId } })
        : null;

    if (!existing) {
      return NextResponse.json(
        { message: `Order "${orderId}" was not found.` },
        { status: 404 }
      );
    }

    const updateData: Record<string, unknown> = {
      status: nextStatus,
    };

    if (nextStatus === 'OUT_FOR_DELIVERY') {
      updateData.dispatchedAt = new Date();
    } else if (nextStatus === 'DELIVERED') {
      updateData.deliveredAt = new Date();
    }

    if (proofUrl) {
      updateData.deliveryProofUrl = proofUrl;
    }
    if (deliveryNotes) {
      updateData.deliveryNotes = deliveryNotes;
    }

    const updated =
      typeof db.order?.update === 'function'
        ? await db.order.update({
            where: { id: orderId },
            data: updateData,
          })
        : {
            id: orderId,
            status: nextStatus,
            deliveryProofUrl: proofUrl,
            deliveryNotes,
          };

    return NextResponse.json({
      tripToken,
      order: {
        id: updated.id,
        status: updated.status,
        deliveryProofUrl: updated.deliveryProofUrl ?? proofUrl,
        deliveryNotes: updated.deliveryNotes ?? deliveryNotes,
        updatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error('[PATCH /api/rider/[tripToken]] Error:', err);
    return NextResponse.json(
      { message: 'Failed to log rider drop-off status update.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  return handleDropOffUpdate(req, context);
}

export async function POST(
  req: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  return handleDropOffUpdate(req, context);
}