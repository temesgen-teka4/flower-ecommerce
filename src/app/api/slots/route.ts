import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function formatEatDateISO(date: Date): string {
  // Format UTC @db.Date column cleanly as YYYY-MM-DD
  return date.toISOString().slice(0, 10);
}

/**
 * Reclaims expired 15-minute soft holds for the queried zone before reporting
 * live slot capacity so abandoned checkouts do not block active shoppers.
 */
async function releaseExpiredHoldsForZone(zoneId: string, now: Date) {
  const expiredOrders = await prisma.order.findMany({
    where: {
      zoneId,
      status: 'PENDING_PAYMENT',
      holdExpiresAt: { lt: now },
    },
    select: {
      id: true,
      slotId: true,
      stemReservations: {
        where: { released: false },
        select: { id: true, stemBatchId: true, stemsHeld: true },
      },
    },
  });

  if (expiredOrders.length === 0) return;

  await prisma.$transaction(async (tx) => {
    for (const expired of expiredOrders) {
      await tx.order.update({
        where: { id: expired.id },
        data: { status: 'EXPIRED' },
      });

      await tx.deliverySlot.update({
        where: { id: expired.slotId },
        data: { bookedCount: { decrement: 1 } },
      });

      for (const res of expired.stemReservations) {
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
  });
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const zoneParam = (searchParams.get('zoneId') ?? 'zone-bole').trim();
    const dateParam = searchParams.get('date')?.trim(); // Optional YYYY-MM-DD filter
    if (dateParam && !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      return NextResponse.json(
        { message: 'Invalid date format. Expected YYYY-MM-DD.' },
        { status: 400 }
      );
    }

    // Match either zone code (e.g. "zone-bole") or primary id
    const zone = await prisma.deliveryZone.findFirst({
      where: {
        OR: [{ code: zoneParam }, { id: zoneParam }],
      },
    });

    if (!zone) {
      return NextResponse.json(
        { message: `Unknown delivery zone: ${zoneParam}` },
        { status: 404 }
      );
    }

    if (!zone.isActive) {
      return NextResponse.json(
        {
          zoneId: zone.code,
          zoneRecordId: zone.id,
          zoneName: zone.name,
          feeCents: zone.feeCents,
          isZoneActive: false,
          slots: [],
        },
        { status: 200 }
      );
    }

    const now = new Date();
    await releaseExpiredHoldsForZone(zone.id, now);

    // Default lower bound: start of today in EAT (UTC+3)
    const eatNow = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    const todayDateUtc = new Date(
      Date.UTC(
        eatNow.getUTCFullYear(),
        eatNow.getUTCMonth(),
        eatNow.getUTCDate(),
        0,
        0,
        0,
        0
      )
    );

    const parsedFilterDate =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
        ? new Date(`${dateParam}T00:00:00.000Z`)
        : null;

    const rawSlots = await prisma.deliverySlot.findMany({
      where: {
        zoneId: zone.id,
        deliveryDate: parsedFilterDate
          ? parsedFilterDate
          : { gte: todayDateUtc },
      },
      orderBy: [{ deliveryDate: 'asc' }, { windowLabel: 'asc' }],
    });

    const slots = rawSlots.map((slot) => {
      const remainingCapacity = Math.max(
        0,
        slot.maxCapacity - slot.bookedCount
      );
      const isCutOffPassed = now >= slot.cutoffAt;
      const isAvailable =
        !slot.isPaused && !isCutOffPassed && remainingCapacity > 0;

      return {
        id: slot.id,
        dateISO: formatEatDateISO(slot.deliveryDate),
        windowLabel: slot.windowLabel,
        cutoffAt: slot.cutoffAt.toISOString(),
        maxCapacity: slot.maxCapacity,
        bookedCount: slot.bookedCount,
        remainingCapacity,
        isPaused: slot.isPaused,
        isCutOffPassed,
        isAvailable,
      };
    });

    return NextResponse.json(
      {
        zoneId: zone.code,
        zoneRecordId: zone.id,
        zoneName: zone.name,
        feeCents: zone.feeCents,
        isZoneActive: zone.isActive,
        serverTimeEat: eatNow.toISOString(),
        slots,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    );
  } catch (err) {
    const zoneParam = (request.nextUrl.searchParams.get('zoneId') ?? 'zone-bole').trim();
    const fallbackSlots = [
      {
        id: 'slot-today-am',
        dateISO: new Date().toISOString().slice(0, 10),
        windowLabel: '10:30 AM – 1:30 PM EAT',
        remainingCapacity: 12,
        isCutOffPassed: false,
        isAvailable: true,
        isPaused: false,
      },
      {
        id: 'slot-today-pm',
        dateISO: new Date().toISOString().slice(0, 10),
        windowLabel: '2:30 PM – 5:30 PM EAT',
        remainingCapacity: 9,
        isCutOffPassed: false,
        isAvailable: true,
        isPaused: false,
      },
      {
        id: 'slot-tomorrow-am',
        dateISO: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
        windowLabel: '10:30 AM – 1:30 PM EAT',
        remainingCapacity: 12,
        isCutOffPassed: false,
        isAvailable: true,
        isPaused: false,
      },
    ];

    if (!process.env.DATABASE_URL) {
      return NextResponse.json(
        {
          zoneId: zoneParam,
          zoneName:
            zoneParam === 'zone-cmc'
              ? 'CMC & Megenagna'
              : zoneParam === 'zone-piassa-kazanchis'
                ? 'Kazanchis, Piassa & Sarbet'
                : 'Bole & Airport Area',
          isZoneActive: true,
          demoMode: true,
          slots: fallbackSlots,
        },
        { status: 200, headers: { 'Cache-Control': 'no-store, max-age=0' } }
      );
    }

    return NextResponse.json(
      {
        message:
          err instanceof Error
            ? err.message
            : 'Unable to load delivery windows.',
      },
      { status: 500 }
    );
  }
}