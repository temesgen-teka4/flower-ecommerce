'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { CutoffBanner } from '@/components/CutoffBanner';

interface StemBatchDTO {
  id: string;
  batchCode: string;
  harvestDate: string;
  coolerTempC: number;
  stemsRemaining: number;
  expiresAt: string | null;
}

interface StemSkuPrepDTO {
  id: string;
  skuCode: string;
  name: string;
  color: string;
  flowerType: string;
  stemsOnHand: number;
  stemsReservedForOrders: number;
  stemsHeldInCheckouts: number;
  batches: StemBatchDTO[];
}

interface AdminPrepResponse {
  stems?: StemSkuPrepDTO[];
  sameDayPaused?: boolean;
  cutoffHourEat?: number;
}

export default function AdminPrepPage() {
  const [stems, setStems] = useState<StemSkuPrepDTO[]>([]);
  const [resolvedKey, setResolvedKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [colorFilter, setColorFilter] = useState<string>('ALL');
  const [onlyShortages, setOnlyShortages] = useState<boolean>(false);
  const [sameDayPaused, setSameDayPaused] = useState<boolean>(false);
  const [togglingPause, setTogglingPause] = useState<boolean>(false);

  const queryKey = `${colorFilter}|${onlyShortages ? 'shortages' : 'all'}`;
  const loading = resolvedKey !== queryKey;

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (colorFilter !== 'ALL') {
      params.set('color', colorFilter);
    }
    if (onlyShortages) {
      params.set('onlyShortages', 'true');
    }

    const query = params.toString();
    const url = query ? `/api/admin/prep?${query}` : '/api/admin/prep';

    fetch(url, { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json()) as AdminPrepResponse & {
          message?: string;
        };
        if (!res.ok) {
          throw new Error(
            data?.message ?? 'Unable to load cooler batch & stem demand data.'
          );
        }

        const list = Array.isArray(data.stems) ? data.stems : [];
        setErrorMsg(null);
        setStems(list);
        if (typeof data.sameDayPaused === 'boolean') {
          setSameDayPaused(data.sameDayPaused);
        }
        setResolvedKey(queryKey);
      })
      .catch((err) => {
        if ((err as Error)?.name === 'AbortError') return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to load cold-chain prep sheet.'
        );
        setResolvedKey(queryKey);
      });

    return () => controller.abort();
  }, [queryKey, colorFilter, onlyShortages]);

  const availableColors = useMemo(() => {
    const set = new Set<string>();
    for (const stem of stems) {
      if (stem.color) {
        set.add(stem.color);
      }
    }
    return Array.from(set).sort();
  }, [stems]);

  const summary = useMemo(() => {
    let totalOnHand = 0;
    let totalNeeded = 0;
    let shortageSkus = 0;

    for (const s of stems) {
      totalOnHand += s.stemsOnHand;
      const needed = s.stemsReservedForOrders + s.stemsHeldInCheckouts;
      totalNeeded += needed;
      if (needed > s.stemsOnHand) {
        shortageSkus += 1;
      }
    }

    return {
      skuCount: stems.length,
      totalOnHand,
      totalNeeded,
      shortageSkus,
    };
  }, [stems]);

  async function handleToggleSameDayPause() {
    const nextPaused = !sameDayPaused;
    setTogglingPause(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/admin/settings/same-day-pause', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paused: nextPaused }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          payload?.message ?? 'Unable to update same-day delivery state.'
        );
      }
      setSameDayPaused(nextPaused);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to toggle same-day cut-off control.'
      );
    } finally {
      setTogglingPause(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      <CutoffBanner />

      <header className="sticky top-0 z-30 border-b border-[#E7E5E4] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/admin"
              className="font-serif-editorial text-2xl font-semibold tracking-tight text-[#1E3A2F]"
            >
              Petals &amp; Stem · Cooler &amp; Prep
            </Link>
            <nav className="flex items-center gap-4 text-xs font-semibold text-[#57534E]">
              <Link href="/admin" className="transition hover:text-[#1C1917]">
                Slot Queue
              </Link>
              <Link href="/admin/prep" className="text-[#1E3A2F]">
                Cooler &amp; Prep
              </Link>
              <Link href="/shop" className="transition hover:text-[#1C1917]">
                Storefront
              </Link>
            </nav>
          </div>

          <button
            type="button"
            disabled={togglingPause}
            onClick={handleToggleSameDayPause}
            className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 ${
              sameDayPaused
                ? 'border-[#C85A32] bg-[#C85A32] text-white hover:bg-[#a84824]'
                : 'border-[#E7E5E4] bg-[#FAF8F5] text-[#1C1917] hover:bg-[#F1F3EE]'
            }`}
          >
            {togglingPause
              ? 'Updating...'
              : sameDayPaused
                ? 'Same-Day Cut-Off Paused · Resume'
                : 'Pause Same-Day Orders'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
        {/* Cold-Chain & Demand KPIs */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
              Tracked Stem SKUs
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1C1917]">
              {summary.skuCount}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
              Total Cooler Stems On Hand
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1E3A2F]">
              {summary.totalOnHand}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
              Committed + Active Holds
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1C1917]">
              {summary.totalNeeded}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
              SKUs Needing Substitution / Restock
            </p>
            <p
              className={`mt-1 text-2xl font-bold tabular-nums ${
                summary.shortageSkus > 0 ? 'text-[#C85A32]' : 'text-[#1E3A2F]'
              }`}
            >
              {summary.shortageSkus}
            </p>
          </div>
        </section>

        {/* Filter Bar */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7E5E4] bg-white p-4">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="prep-color-filter"
              className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]"
            >
              Stem Color
            </label>
            <select
              id="prep-color-filter"
              value={colorFilter}
              onChange={(e) => setColorFilter(e.target.value)}
              className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#1C1917]"
            >
              <option value="ALL">All Colors</option>
              {availableColors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#1C1917]">
            <input
              type="checkbox"
              checked={onlyShortages}
              onChange={(e) => setOnlyShortages(e.target.checked)}
              className="h-4 w-4 rounded border-[#E7E5E4] accent-[#1E3A2F]"
            />
            <span>Show only low-stock / shortage SKUs</span>
          </label>
        </section>

        {errorMsg && (
          <div className="rounded-xl border border-[#C85A32]/40 bg-orange-50 px-4 py-3 text-xs font-semibold text-[#C85A32]">
            {errorMsg}
          </div>
        )}

        {/* Stem SKU & Batch Table */}
        {loading ? (
          <div className="h-72 animate-pulse rounded-2xl border border-[#E7E5E4] bg-white p-5" />
        ) : stems.length === 0 ? (
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-12 text-center">
            <h2 className="font-serif-editorial text-2xl font-semibold text-[#1C1917]">
              No stem SKUs match this filter
            </h2>
            <p className="mt-1 text-xs text-[#57534E]">
              Clear color or shortage filters to inspect all cooler batches.
            </p>
          </div>
        ) : (
          <section className="space-y-4">
            {stems.map((stem) => {
              const totalDemand =
                stem.stemsReservedForOrders + stem.stemsHeldInCheckouts;
              const netAvailableAfterDemand = stem.stemsOnHand - totalDemand;
              const isShort = netAvailableAfterDemand < 0;

              return (
                <article
                  key={stem.id}
                  className="rounded-2xl border border-[#E7E5E4] bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E7E5E4] pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#57534E]">
                          {stem.skuCode}
                        </span>
                        <span className="rounded-full bg-[#F1F3EE] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1E3A2F]">
                          {stem.color}
                        </span>
                        <span className="rounded-full border border-[#E7E5E4] bg-[#FAF8F5] px-2.5 py-0.5 text-[10px] font-medium text-[#57534E]">
                          {stem.flowerType}
                        </span>
                        {isShort && (
                          <span className="rounded-full border border-[#C85A32]/40 bg-orange-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#C85A32]">
                            Shortage: {Math.abs(netAvailableAfterDemand)} stems
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1 font-serif-editorial text-xl font-semibold text-[#1C1917]">
                        {stem.name}
                      </h2>
                    </div>

                    <div className="grid grid-cols-3 gap-4 text-right text-xs">
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-[#57534E]">
                          On Hand
                        </p>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-[#1C1917]">
                          {stem.stemsOnHand}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-[#57534E]">
                          Confirmed Demand
                        </p>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-[#1E3A2F]">
                          {stem.stemsReservedForOrders}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-[#57534E]">
                          15m Checkout Holds
                        </p>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-[#57534E]">
                          {stem.stemsHeldInCheckouts}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Cooler Batches */}
                  <div className="mt-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
                      Active Cooler Batches
                    </p>
                    {stem.batches.length === 0 ? (
                      <p className="mt-1.5 text-xs text-[#57534E]">
                        No active batch rows recorded for this SKU.
                      </p>
                    ) : (
                      <div className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {stem.batches.map((batch) => (
                          <div
                            key={batch.id}
                            className="rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] p-3 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-bold text-[#1C1917]">
                                {batch.batchCode}
                              </span>
                              <span className="font-bold tabular-nums text-[#1E3A2F]">
                                {batch.stemsRemaining} stems
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-[#57534E]">
                              Harvest: {batch.harvestDate} · Cooler{' '}
                              {batch.coolerTempC}°C
                            </p>
                            {batch.expiresAt && (
                              <p className="mt-0.5 text-[10px] text-[#57534E]">
                                Condition window through: {batch.expiresAt}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
}