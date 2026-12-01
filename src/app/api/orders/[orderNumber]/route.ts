import { NextRequest, NextResponse } from 'next/server';
import type { OrderStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export interface OrderTimelineStep {
  key: 'CONFIRMED' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'DELIVERED';
  label: string;
  description: string;
  completed: boolean;
  active: boolean;
  timestamp: string | null;
}

const ORDERED_STAGES: Array<{
  key: 'CONFIRMED' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'DELIVERED';
  label: string;
  description: string;
}> = [
  {
    key: 'CONFIRMED',
    label: 'Order Confirmed',
    description: 'Payment verified and delivery window locked.',
  },
  {
    key: 'PREPARING',
    label: 'Florist Bench Prep',
    description: 'Fresh stems conditioned and hand-tied to recipe.',
  },
  {
    key: 'OUT_FOR_DELIVERY',
    label: 'Out for Delivery',
    description: 'Courier en route with enclosure card and arrangement.',
  },
  {
    key: 'DELIVERED',
    label: 'Delivered',
    description: 'Handed over and drop-off proof recorded.',
  },
];

function getStageRank(status: OrderStatus): number {
  switch (status) {
    case 'PENDING_PAYMENT':
    case 'EXPIRED':
    case 'CANCELLED':
      return 0;
    case 'CONFIRMED':
      return 1;
    case 'PREPARING':
      return 2;
    case 'OUT_FOR_DELIVERY':
      return 3;
    case 'DELIVERED':
      return 4;
    default:
      return 0;
  }
}

function buildTimelineSteps(
  status: OrderStatus,
  paidAt: Date | null,
  dispatchedAt: Date | null,
  deliveredAt: Date | null
): OrderTimelineStep[] {
  const currentRank = getStageRank(status);

  return ORDERED_STAGES.map((stage, idx) => {
    const stepRank = idx + 1;
    const completed = currentRank >= stepRank;
    const active = currentRank === stepRank && status !== 'DELIVERED';

    let timestamp: string | null = null;
    if (stage.key === 'CONFIRMED' && paidAt) {
      timestamp = paidAt.toISOString();
    } else if (stage.key === 'OUT_FOR_DELIVERY' && dispatchedAt) {
      timestamp = dispatchedAt.toISOString();
    } else if (stage.key === 'DELIVERED' && deliveredAt) {
      timestamp = deliveredAt.toISOString();
    }

    return {
      key: stage.key,
      label: stage.label,
      description: stage.description,
      completed,
      active,
      timestamp,
    };
  });
}

export async function GET(
  _request: NextRequest,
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

    if (!process.env.DATABASE_URL) {
      return NextResponse.json(
        {
          orderNumber: normalizedOrderNumber,
          status: 'CONFIRMED',
          currency: 'ETB',
          subtotalCents: 240000,
          deliveryFeeCents: 25000,
          totalCents: 265000,
          holdExpiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
          paidAt: new Date().toISOString(),
          dispatchedAt: null,
          deliveredAt: null,
          createdAt: new Date().toISOString(),
          sender: { isAnonymous: false, displayName: 'Demo Sender' },
          delivery: {
            zoneCode: 'zone-bole',
            zoneName: 'Bole & Airport Area',
            deliveryDate: new Date().toISOString().slice(0, 10),
            windowLabel: '2:30 PM – 5:30 PM EAT',
            recipientName: 'Demo Recipient',
            recipientPhone: '+251911000000',
            deliveryAddress: 'Bole, Addis Ababa',
            landmark: null,
            handoffRule: 'HAND_TO_RECIPIENT',
            giftMessage: 'Fresh flowers sent with care.',
            substitutionConsent: true,
            riderName: null,
            riderPhone: null,
            proofPhotoUrl: null,
            recipientReceived: null,
            deliveryNotes: null,
          },
          items: [],
          timeline: [
            { key: 'CONFIRMED', label: 'Order Confirmed', description: 'Payment verified and delivery window locked.', completed: true, active: true, timestamp: new Date().toISOString() },
            { key: 'PREPARING', label: 'Florist Bench Prep', description: 'Fresh stems conditioned and hand-tied to recipe.', completed: false, active: false, timestamp: null },
            { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', description: 'Courier en route with enclosure card and arrangement.', completed: false, active: false, timestamp: null },
            { key: 'DELIVERED', label: 'Delivered', description: 'Handed over and drop-off proof recorded.', completed: false, active: false, timestamp: null },
          ],
        },
        { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    const order = await prisma.order.findFirst({
      where: {
        orderNumber: {
          equals: normalizedOrderNumber,
          mode: 'insensitive',
        },
      },
      include: {
        zone: {
          select: { code: true, name: true, feeCents: true },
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
    });

    if (!order) {
      return NextResponse.json(
        { message: `Order ${normalizedOrderNumber} was not found.` },
        { status: 404 }
      );
    }

    const timeline = buildTimelineSteps(
      order.status,
      order.paidAt,
      order.dispatchedAt,
      order.deliveredAt
    );

    return NextResponse.json(
      {
        orderNumber: order.orderNumber,
        status: order.status,
        currency: order.currency,
        subtotalCents: order.subtotalCents,
        deliveryFeeCents: order.deliveryFeeCents,
        totalCents: order.totalCents,
        holdExpiresAt: order.holdExpiresAt.toISOString(),
        paidAt: order.paidAt ? order.paidAt.toISOString() : null,
        dispatchedAt: order.dispatchedAt
          ? order.dispatchedAt.toISOString()
          : null,
        deliveredAt: order.deliveredAt
          ? order.deliveredAt.toISOString()
          : null,
        createdAt: order.createdAt.toISOString(),
        sender: {
          isAnonymous: order.isAnonymous,
          displayName: order.isAnonymous ? 'Anonymous Gifter' : order.senderName,
        },
        delivery: {
          zoneCode: order.zone.code,
          zoneName: order.zone.name,
          deliveryDate: order.slot.deliveryDate.toISOString().slice(0, 10),
          windowLabel: order.slot.windowLabel,
          recipientName: order.recipientName,
          recipientPhone: order.recipientPhone,
          deliveryAddress: order.deliveryAddress,
          landmark: order.landmark,
          handoffRule: order.handoffRule,
          giftMessage: order.giftMessage,
          substitutionConsent: order.substitutionConsent,
          riderName: order.riderName,
          riderPhone: order.riderPhone,
          proofPhotoUrl: order.proofPhotoUrl,
          recipientReceived: order.recipientReceived,
          deliveryNotes: order.deliveryNotes,
        },
        items: order.items.map((item) => ({
          id: item.id,
          bouquetId: item.bouquetId,
          bouquetName: item.bouquetName,
          tierName: item.tierName,
          stemCount: item.stemCount,
          unitPriceCents: item.unitPriceCents,
          quantity: item.quantity,
          addOns: item.addOns,
        })),
        timeline,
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
            : 'Unable to fetch order status.',
      },
      { status: 500 }
    );
  }
}