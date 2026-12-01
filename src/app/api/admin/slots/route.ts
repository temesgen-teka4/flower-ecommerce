import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface PatchSlotRequestBody {
  slotId?: unknown;
  isPaused?: unknown;
  maxCapacity?: unknown;
}

function formatDateISO(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * GET /api/admin/slots
 * Lists delivery slots across zones with capacity utilization and pause state.
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const zoneFilter = searchParams.get('zoneId')?.trim();
    const dateFilter = searchParams.get('date')?.trim(); // YYYY-MM-DD

    const where: {
      deliveryDate?: Date;
      zone?: { OR: Array<{ code: string } | { id: string }> };
    } = {};

    if (dateFilter && /^\d{4}-\d{2}-\d{2}$/.test(dateFilter)) {
      where.deliveryDate = new Date(`${dateFilter}T00:00:00.000Z`);
    }

    if (zoneFilter && zoneFilter !== 'all') {
      where.zone = {
        OR: [{ code: zoneFilter }, { id: zoneFilter }],
      };
    }

    const now = new Date();
    const slots = await prisma.deliverySlot.findMany({
      where,
      include: {
        zone: {
          select: { id: true, code: true, name: true, feeCents: true },
        },
      },
      orderBy: [
        { deliveryDate: 'asc' },
        { windowLabel: 'asc' },
        { zone: { name: 'asc' } },
      ],
    });

    return NextResponse.json(
      {
        slots: slots.map((slot) => ({
          id: slot.id,
          zoneId: slot.zone.id,
          zoneCode: slot.zone.code,
          zoneName: slot.zone.name,
          feeCents: slot.zone.feeCents,
          dateISO: formatDateISO(slot.deliveryDate),
          windowLabel: slot.windowLabel,
          cutoffAt: slot.cutoffAt.toISOString(),
          isCutOffPassed: now >= slot.cutoffAt,
          maxCapacity: slot.maxCapacity,
          bookedCount: slot.bookedCount,
          remainingCapacity: Math.max(0, slot.maxCapacity - slot.bookedCount),
          isPaused: slot.isPaused,
        })),
      },
      {
        status: 200,
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error
            ? err.message
            : 'Unable to load admin delivery slots.',
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/slots
 * Updates a slot's emergency pause state (isPaused) and/or maximum order capacity (maxCapacity).
 */
export async function PATCH(request: NextRequest) {
  try {
    let body: PatchSlotRequestBody | null = null;
    try {
      body = (await request.json()) as PatchSlotRequestBody;
    } catch {
      return NextResponse.json(
        { message: 'Malformed JSON body in slot update request.' },
        { status: 400 }
      );
    }

    const slotId =
      typeof body?.slotId === 'string' ? body.slotId.trim() : '';
    if (!slotId) {
      return NextResponse.json(
        { message: 'slotId is required.' },
        { status: 400 }
      );
    }

    const hasIsPaused = typeof body?.isPaused === 'boolean';
    const hasMaxCapacity =
      typeof body?.maxCapacity === 'number' &&
      Number.isInteger(body.maxCapacity);

    if (body?.isPaused !== undefined && !hasIsPaused) {
      return NextResponse.json(
        { message: 'isPaused must be a boolean.' },
        { status: 400 }
      );
    }

    if (body?.maxCapacity !== undefined && !hasMaxCapacity) {
      return NextResponse.json(
        { message: 'maxCapacity must be an integer.' },
        { status: 400 }
      );
    }

    if (!hasIsPaused && !hasMaxCapacity) {
      return NextResponse.json(
        {
          message:
            'Provide at least one field to update: isPaused or maxCapacity.',
        },
        { status: 400 }
      );
    }

    const nextMaxCapacity = hasMaxCapacity
      ? (body!.maxCapacity as number)
      : undefined;

    if (nextMaxCapacity !== undefined && (nextMaxCapacity < 0 || nextMaxCapacity > 500)) {
      return NextResponse.json(
        { message: 'maxCapacity must be between 0 and 500.' },
        { status: 400 }
      );
    }

    const existing = await prisma.deliverySlot.findUnique({
      where: { id: slotId },
      include: {
        zone: { select: { id: true, code: true, name: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { message: 'Delivery slot not found.' },
        { status: 404 }
      );
    }

    if (
      nextMaxCapacity !== undefined &&
      nextMaxCapacity < existing.bookedCount
    ) {
      return NextResponse.json(
        {
          message: `Cannot lower maxCapacity below current booked orders (${existing.bookedCount}).`,
        },
        { status: 409 }
      );
    }

    const updated = await prisma.deliverySlot.update({
      where: { id: slotId },
      data: {
        ...(hasIsPaused ? { isPaused: body!.isPaused as boolean } : {}),
        ...(nextMaxCapacity !== undefined
          ? { maxCapacity: nextMaxCapacity }
          : {}),
      },
      include: {
        zone: { select: { id: true, code: true, name: true } },
      },
    });

    return NextResponse.json(
      {
        ok: true,
        slot: {
          id: updated.id,
          zoneId: updated.zone.id,
          zoneCode: updated.zone.code,
          zoneName: updated.zone.name,
          dateISO: formatDateISO(updated.deliveryDate),
          windowLabel: updated.windowLabel,
          maxCapacity: updated.maxCapacity,
          bookedCount: updated.bookedCount,
          remainingCapacity: Math.max(
            0,
            updated.maxCapacity - updated.bookedCount
          ),
          isPaused: updated.isPaused,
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
            : 'Unable to update delivery slot.',
      },
      { status: 500 }
    );
  }
}