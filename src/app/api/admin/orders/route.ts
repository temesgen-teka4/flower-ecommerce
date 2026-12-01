import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const VALID_STATUSES = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'IN_PREP',
  'READY_FOR_DISPATCH',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
] as const;

type OrderStatus = (typeof VALID_STATUSES)[number];

interface RawOrderItem {
  id: string;
  quantity?: number | null;
  bouquetName?: string | null;
  tierName?: string | null;
  stemCount?: number | null;
  addOns?: unknown;
  bouquet?: { name?: string | null } | null;
  tier?: { tierName?: string | null; name?: string | null; stemCount?: number | null } | null;
}

interface RawOrderRecord {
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
  senderName?: string | null;
  buyerName?: string | null;
  isAnonymousGift?: boolean | null;
  giftMessage?: string | null;
  totalCents?: number | null;
  status?: string | null;
  createdAt?: string | Date | null;
  items?: RawOrderItem[];
  orderItems?: RawOrderItem[];
}

function formatDateKey(value: string | Date | null | undefined): string {
  if (!value) return 'Unscheduled';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
    return trimmed;
  }
  if (Number.isNaN(value.getTime())) return 'Unscheduled';
  return value.toISOString().slice(0, 10);
}

function normalizeStatus(raw: string | null | undefined): OrderStatus {
  const upper = (raw ?? 'CONFIRMED').toUpperCase();
  if ((VALID_STATUSES as readonly string[]).includes(upper)) {
    return upper as OrderStatus;
  }
  return 'CONFIRMED';
}

function parseAddOnsSummary(rawAddOns: unknown): string[] {
  if (!Array.isArray(rawAddOns)) return [];
  return rawAddOns
    .map((entry) => {
      if (typeof entry === 'string') return entry;
      if (entry && typeof entry === 'object' && 'name' in entry) {
        return String((entry as { name?: unknown }).name ?? '');
      }
      return '';
    })
    .filter(Boolean);
}

function normalizeOrder(record: RawOrderRecord, index: number) {
  const isAnonymousGift = Boolean(record.isAnonymousGift);
  const rawSender = record.senderName ?? record.buyerName ?? null;
  const rawItems = Array.isArray(record.items)
    ? record.items
    : Array.isArray(record.orderItems)
      ? record.orderItems
      : [];

  return {
    id: record.id,
    orderNumber:
      record.orderNumber ?? `ORD-${String(index + 1001).padStart(4, '0')}`,
    deliveryDate: formatDateKey(record.deliveryDate),
    deliverySlotLabel:
      record.deliverySlotLabel ?? record.timeSlotLabel ?? 'Morning Window (9:00 AM - 12:00 PM)',
    zoneName:
      record.zoneName ?? record.deliveryZone?.name ?? 'Bole / Atlas · Addis Ababa',
    recipientName: record.recipientName ?? 'Recipient',
    recipientPhone: record.recipientPhone ?? '',
    landmarkNotes: record.landmarkNotes ?? null,
    handoffRule: record.handoffRule ?? null,
    senderName: isAnonymousGift ? null : rawSender,
    isAnonymousGift,
    giftMessage: record.giftMessage ?? null,
    totalCents: typeof record.totalCents === 'number' ? record.totalCents : 0,
    status: normalizeStatus(record.status),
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
      addOnsSummary: parseAddOnsSummary(item.addOns),
    })),
  };
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(req.url);
    const statusFilter = searchParams.get('status')?.trim().toUpperCase() ?? '';
    const deliveryDateFilter = searchParams.get('deliveryDate')?.trim() ?? '';

    const where: Record<string, unknown> = {};
    if (
      statusFilter &&
      statusFilter !== 'ALL' &&
      (VALID_STATUSES as readonly string[]).includes(statusFilter)
    ) {
      where.status = statusFilter;
    }

    const db = prisma as unknown as {
      order: {
        findMany: (args: Record<string, unknown>) => Promise<RawOrderRecord[]>;
      };
      storeSetting?: {
        findFirst?: (args?: Record<string, unknown>) => Promise<{
          sameDayPaused?: boolean;
          value?: string;
        } | null>;
      };
    };

    const rawOrders = await db.order.findMany({
      where,
      orderBy: [{ deliveryDate: 'asc' }, { createdAt: 'desc' }],
      include: {
        items: true,
        deliveryZone: true,
      },
    });

    let orders = rawOrders.map((record, idx) => normalizeOrder(record, idx));

    if (deliveryDateFilter && deliveryDateFilter.toUpperCase() !== 'ALL') {
      orders = orders.filter((o) => o.deliveryDate === deliveryDateFilter);
    }

    let sameDayPaused = false;
    if (typeof db.storeSetting?.findFirst === 'function') {
      const setting = await db.storeSetting.findFirst();
      if (typeof setting?.sameDayPaused === 'boolean') {
        sameDayPaused = setting.sameDayPaused;
      } else if (setting?.value === 'true') {
        sameDayPaused = true;
      }
    }

    return NextResponse.json({
      orders,
      sameDayPaused,
    });
  } catch (err) {
    console.error('[GET /api/admin/orders] Error:', err);
    return NextResponse.json(
      { message: 'Failed to load admin order fulfillment queue.' },
      { status: 500 }
    );
  }
}