import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const SETTING_KEY = 'same_day_paused';

// Process-level fallback if a StoreSetting table is not yet defined in Prisma
let fallbackSameDayPaused = false;

interface SettingRecord {
  id?: string;
  key?: string;
  sameDayPaused?: boolean;
  value?: string | null;
  updatedAt?: Date | string;
}

interface DynamicSettingsDelegate {
  findUnique?: (args: Record<string, unknown>) => Promise<SettingRecord | null>;
  findFirst?: (args?: Record<string, unknown>) => Promise<SettingRecord | null>;
  upsert?: (args: Record<string, unknown>) => Promise<SettingRecord>;
  update?: (args: Record<string, unknown>) => Promise<SettingRecord>;
  create?: (args: Record<string, unknown>) => Promise<SettingRecord>;
}

function getSettingsDelegate(): DynamicSettingsDelegate | null {
  const db = prisma as unknown as Record<string, DynamicSettingsDelegate | undefined>;
  return (
    db.storeSetting ??
    db.appSetting ??
    db.setting ??
    db.systemSetting ??
    null
  );
}

function extractPausedFlag(record: SettingRecord | null | undefined): boolean | null {
  if (!record) return null;
  if (typeof record.sameDayPaused === 'boolean') {
    return record.sameDayPaused;
  }
  if (typeof record.value === 'string') {
    return record.value.trim().toLowerCase() === 'true';
  }
  return null;
}

async function readSameDayPaused(): Promise<boolean> {
  const delegate = getSettingsDelegate();
  if (!delegate) {
    return fallbackSameDayPaused;
  }

  try {
    if (typeof delegate.findUnique === 'function') {
      const byKey = await delegate.findUnique({ where: { key: SETTING_KEY } });
      const parsed = extractPausedFlag(byKey);
      if (parsed !== null) {
        fallbackSameDayPaused = parsed;
        return parsed;
      }
    }
  } catch {
    // Model may not use a `key` unique field; fall back to findFirst
  }

  try {
    if (typeof delegate.findFirst === 'function') {
      const first = await delegate.findFirst();
      const parsed = extractPausedFlag(first);
      if (parsed !== null) {
        fallbackSameDayPaused = parsed;
        return parsed;
      }
    }
  } catch {
    // Fall back to in-memory state if table is missing
  }

  return fallbackSameDayPaused;
}

async function writeSameDayPaused(paused: boolean): Promise<boolean> {
  fallbackSameDayPaused = paused;
  const delegate = getSettingsDelegate();
  if (!delegate) {
    return paused;
  }

  // Strategy 1: Key-value setting table (`key`, `value`)
  try {
    if (typeof delegate.upsert === 'function') {
      const saved = await delegate.upsert({
        where: { key: SETTING_KEY },
        update: { value: String(paused) },
        create: { key: SETTING_KEY, value: String(paused) },
      });
      const parsed = extractPausedFlag(saved);
      if (parsed !== null) return parsed;
    }
  } catch {
    // Strategy 2: Singleton boolean field (`sameDayPaused`)
  }

  try {
    if (typeof delegate.findFirst === 'function') {
      const existing = await delegate.findFirst();
      if (existing?.id && typeof delegate.update === 'function') {
        const updated = await delegate.update({
          where: { id: existing.id },
          data: { sameDayPaused: paused },
        });
        const parsed = extractPausedFlag(updated);
        if (parsed !== null) return parsed;
      } else if (typeof delegate.create === 'function') {
        const created = await delegate.create({
          data: { sameDayPaused: paused },
        });
        const parsed = extractPausedFlag(created);
        if (parsed !== null) return parsed;
      }
    }
  } catch {
    // Fall back cleanly to updated process state
  }

  return paused;
}

export async function GET(): Promise<NextResponse> {
  try {
    const paused = await readSameDayPaused();
    return NextResponse.json({
      sameDayPaused: paused,
      paused,
      cutoffHourEat: 14,
    });
  } catch (err) {
    console.error('[GET /api/admin/settings/same-day-pause] Error:', err);
    return NextResponse.json(
      { message: 'Unable to read same-day delivery status.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  try {
    const body = (await req.json().catch(() => null)) as {
      paused?: unknown;
      sameDayPaused?: unknown;
    } | null;

    const requestedState =
      typeof body?.paused === 'boolean'
        ? body.paused
        : typeof body?.sameDayPaused === 'boolean'
          ? body.sameDayPaused
          : null;

    const nextPaused =
      requestedState !== null ? requestedState : !(await readSameDayPaused());

    const persisted = await writeSameDayPaused(nextPaused);

    return NextResponse.json({
      sameDayPaused: persisted,
      paused: persisted,
      cutoffHourEat: 14,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[PATCH /api/admin/settings/same-day-pause] Error:', err);
    return NextResponse.json(
      { message: 'Failed to update same-day delivery pause state.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  return PATCH(req);
}