import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getDailyStemPrep } from '@/lib/services/getDailyStemPrep';

export interface CoolerBatchPayload {
  id: string;
  batchCode: string;
  harvestDate: string;
  coolerTempC: number;
  stemsRemaining: number;
  expiresAt: string | null;
}

export interface StemSkuPrepPayload {
  id: string;
  skuCode: string;
  name: string;
  color: string;
  flowerType: string;
  stemsOnHand: number;
  stemsReservedForOrders: number;
  stemsHeldInCheckouts: number;
  batches: CoolerBatchPayload[];
}

interface RawBatch {
  id?: string;
  batchCode?: string;
  code?: string;
  harvestDate?: string | Date | null;
  coolerTempC?: number | null;
  tempC?: number | null;
  stemsRemaining?: number | null;
  remainingStems?: number | null;
  expiresAt?: string | Date | null;
}

interface RawStemRow {
  id: string;
  skuCode?: string;
  code?: string;
  name: string;
  color?: string | null;
  flowerType?: string | null;
  category?: string | null;
  stemsOnHand?: number | null;
  onHand?: number | null;
  stemsReservedForOrders?: number | null;
  reservedStems?: number | null;
  confirmedDemand?: number | null;
  stemsHeldInCheckouts?: number | null;
  heldStems?: number | null;
  checkoutHolds?: number | null;
  batches?: RawBatch[];
  coolerBatches?: RawBatch[];
}

function formatDateLabel(value: string | Date | null | undefined): string {
  if (!value) return 'N/A';
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toISOString().slice(0, 10);
}

function normalizeStems(rows: RawStemRow[]): StemSkuPrepPayload[] {
  return rows.map((row, idx) => {
    const rawBatches = Array.isArray(row.batches)
      ? row.batches
      : Array.isArray(row.coolerBatches)
        ? row.coolerBatches
        : [];

    const batches: CoolerBatchPayload[] = rawBatches.map((b, bIdx) => ({
      id: b.id ?? `${row.id}-batch-${bIdx}`,
      batchCode: b.batchCode ?? b.code ?? `BATCH-${bIdx + 1}`,
      harvestDate: formatDateLabel(b.harvestDate),
      coolerTempC: typeof b.coolerTempC === 'number' ? b.coolerTempC : (b.tempC ?? 4),
      stemsRemaining:
        typeof b.stemsRemaining === 'number'
          ? b.stemsRemaining
          : (b.remainingStems ?? 0),
      expiresAt: b.expiresAt ? formatDateLabel(b.expiresAt) : null,
    }));

    const batchSum = batches.reduce((acc, b) => acc + b.stemsRemaining, 0);
    const stemsOnHand =
      typeof row.stemsOnHand === 'number'
        ? row.stemsOnHand
        : typeof row.onHand === 'number'
          ? row.onHand
          : batchSum;

    const stemsReservedForOrders =
      typeof row.stemsReservedForOrders === 'number'
        ? row.stemsReservedForOrders
        : typeof row.reservedStems === 'number'
          ? row.reservedStems
          : (row.confirmedDemand ?? 0);

    const stemsHeldInCheckouts =
      typeof row.stemsHeldInCheckouts === 'number'
        ? row.stemsHeldInCheckouts
        : typeof row.heldStems === 'number'
          ? row.heldStems
          : (row.checkoutHolds ?? 0);

    return {
      id: row.id,
      skuCode: row.skuCode ?? row.code ?? `SKU-${idx + 1}`,
      name: row.name,
      color: row.color ?? 'Seasonal',
      flowerType: row.flowerType ?? row.category ?? 'Mixed Seasonal',
      stemsOnHand,
      stemsReservedForOrders,
      stemsHeldInCheckouts,
      batches,
    };
  });
}

async function fetchPrepFromServiceOrPrisma(): Promise<{
  stems: StemSkuPrepPayload[];
  sameDayPaused: boolean;
}> {
  const serviceFn = getDailyStemPrep as unknown as (
    arg?: unknown
  ) => Promise<unknown>;

  let serviceOutput: unknown = null;
  try {
    serviceOutput = await serviceFn();
  } catch {
    serviceOutput = await serviceFn(prisma);
  }

  let sameDayPaused = false;
  const db = prisma as unknown as {
    storeSetting?: {
      findFirst?: (args?: Record<string, unknown>) => Promise<{
        sameDayPaused?: boolean;
        value?: string;
      } | null>;
    };
    stemSku?: {
      findMany?: (args?: Record<string, unknown>) => Promise<RawStemRow[]>;
    };
  };

  if (typeof db.storeSetting?.findFirst === 'function') {
    const setting = await db.storeSetting.findFirst();
    if (typeof setting?.sameDayPaused === 'boolean') {
      sameDayPaused = setting.sameDayPaused;
    } else if (setting?.value === 'true') {
      sameDayPaused = true;
    }
  }

  if (Array.isArray(serviceOutput)) {
    return {
      stems: normalizeStems(serviceOutput as RawStemRow[]),
      sameDayPaused,
    };
  }

  if (serviceOutput && typeof serviceOutput === 'object') {
    const obj = serviceOutput as {
      stems?: RawStemRow[];
      items?: RawStemRow[];
      prep?: RawStemRow[];
      sameDayPaused?: boolean;
    };
    if (typeof obj.sameDayPaused === 'boolean') {
      sameDayPaused = obj.sameDayPaused;
    }
    const rawList = obj.stems ?? obj.items ?? obj.prep;
    if (Array.isArray(rawList)) {
      return {
        stems: normalizeStems(rawList),
        sameDayPaused,
      };
    }
  }

  // Fallback direct Prisma query if service returned a non-array summary
  const fallbackRows =
    typeof db.stemSku?.findMany === 'function'
      ? await db.stemSku.findMany({
          include: { batches: true },
          orderBy: { name: 'asc' },
        })
      : [];

  return {
    stems: normalizeStems(fallbackRows),
    sameDayPaused,
  };
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(req.url);
    const colorParam = searchParams.get('color')?.trim() ?? '';
    const onlyShortages = searchParams.get('onlyShortages') === 'true';

    const { stems, sameDayPaused } = await fetchPrepFromServiceOrPrisma();

    let filtered = stems;

    if (colorParam && colorParam.toUpperCase() !== 'ALL') {
      const targetColor = colorParam.toLowerCase();
      filtered = filtered.filter(
        (s) => s.color.toLowerCase() === targetColor
      );
    }

    if (onlyShortages) {
      filtered = filtered.filter((s) => {
        const totalNeeded =
          s.stemsReservedForOrders + s.stemsHeldInCheckouts;
        return totalNeeded > s.stemsOnHand;
      });
    }

    return NextResponse.json({
      stems: filtered,
      sameDayPaused,
      cutoffHourEat: 14,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[GET /api/admin/prep] Error:', err);
    return NextResponse.json(
      { message: 'Failed to compute daily cooler stem prep.' },
      { status: 500 }
    );
  }
}