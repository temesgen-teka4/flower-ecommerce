import { NextRequest, NextResponse } from 'next/server';
import { Prisma, type OrderStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'PENDING_PAYMENT',
  'CONFIRMED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
  'EXPIRED',
]);

function formatDateLabel(date: Date, now: Date): string {
  const iso = date.toISOString().slice(0, 10);
  const eatTodayIso = new Date(now.getTime() + 3 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const eatTomorrowIso = new Date(now.getTime() + 27 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  if (iso === eatTodayIso) return `Today (${iso})`;
  if (iso === eatTomorrowIso) return `Tomorrow (${iso})`;
  return iso;
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const dateParam = searchParams.get('date')?.trim(); // YYYY-MM-DD
    const windowParam = searchParams.get('window')?.trim(); // windowLabel or slotId
    const zoneParam = searchParams.get('zone')?.trim(); // zone code, id, or "all"
    const statusParam = searchParams.get('status')?.trim(); // single, CSV, or "all"

    if (dateParam && !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      return NextResponse.json(
        { message: 'Invalid date format. Expected YYYY-MM-DD.' },
        { status: 400 }
      );
    }

    const where: Prisma.OrderWhereInput = {};

    if (statusParam && statusParam.toLowerCase() !== 'all') {
      const requestedStatuses = statusParam
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter((s): s is OrderStatus =>
          VALID_ORDER_STATUSES.has(s as OrderStatus)
        );

      if (requestedStatuses.length === 0) {
        return NextResponse.json(
          { message: `Unsupported order status filter: ${statusParam}` },
          { status: 400 }
        );
      }

      where.status =
        requestedStatuses.length === 1
          ? requestedStatuses[0]
          : { in: requestedStatuses };
    }

    if (zoneParam && zoneParam.toLowerCase() !== 'all') {
      where.zone = {
        OR: [{ code: zoneParam }, { id: zoneParam }],
      };
    }

    const slotFilter: Prisma.DeliverySlotWhereInput = {};
    if (dateParam) {
      slotFilter.deliveryDate = new Date(`${dateParam}T00:00:00.000Z`);
    }
    if (windowParam && windowParam.toLowerCase() !== 'all') {
      slotFilter.OR = [{ windowLabel: windowParam }, { id: windowParam }];
    }
    if (Object.keys(slotFilter).length > 0) {
      where.slot = slotFilter;
    }

    const now = new Date();

    const orders = await prisma.order.findMany({
      where,
      include: {
        zone: {
          select: { id: true, code: true, name: true, feeCents: true },
        },
        slot: {
          select: { id: true, deliveryDate: true, windowLabel: true },
        },
        items: {
          include: {
            addOns: {
              select: { id: true, name: true, priceCents: true },
            },
          },
        },
      },
      orderBy: [
        { slot: { deliveryDate: 'asc' } },
        { slot: { windowLabel: 'asc' } },
        { createdAt: 'asc' },
      ],
    });

    const formattedOrders = orders.map((order) => ({
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      tripToken: order.tripToken,
      deliveryDateISO: order.slot.deliveryDate.toISOString().slice(0, 10),
      deliveryDateLabel: formatDateLabel(order.slot.deliveryDate, now),
      windowLabel: order.slot.windowLabel,
      zoneId: order.zone.id,
      zoneCode: order.zone.code,
      zoneName: order.zone.name,
      senderName: order.senderName,
      senderPhone: order.senderPhone ?? undefined,
      isAnonymous: order.isAnonymous,
      recipientName: order.recipientName,
      recipientPhone: order.recipientPhone,
      deliveryAddress: order.deliveryAddress,
      landmark: order.landmark ?? undefined,
      handoffRule: order.handoffRule,
      giftMessage: order.giftMessage,
      substitutionConsent: order.substitutionConsent,
      riderName: order.riderName,
      riderPhone: order.riderPhone,
      totalCents: order.totalCents,
      createdAt: order.createdAt.toISOString(),
      items: order.items.map((item) => ({
        id: item.id,
        bouquetName: item.bouquetName,
        tierName: item.tierName,
        stemCount: item.stemCount,
        quantity: item.quantity,
        addOns: item.addOns.map((a) => a.name),
      })),
    }));

    return NextResponse.json(
      {
        count: formattedOrders.length,
        filters: {
          date: dateParam ?? null,
          window: windowParam ?? null,
          zone: zoneParam ?? null,
          status: statusParam ?? null,
        },
        orders: formattedOrders,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error
            ? err.message
            : 'Unable to load florist fulfillment orders.',
      },
      { status: 500 }
    );
  }
}