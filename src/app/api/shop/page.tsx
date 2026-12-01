'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CutoffBanner } from '@/components/CutoffBanner';
import { CartDrawer } from '@/components/CartDrawer';
import { formatMoney } from '@/lib/money';
import { useCheckoutStore } from '@/store/checkoutStore';

interface BouquetRecipeDTO {
  stemSkuId: string;
  skuCode: string;
  stemName: string;
  color: string;
  stemsRequired: number;
}

interface BouquetTierDTO {
  id: string;
  tierName: string;
  stemCount: number;
  priceCents: number;
  description: string | null;
  recipes: BouquetRecipeDTO[];
}

interface BouquetDTO {
  id: string;
  slug: string;
  name: string;
  description: string;
  occasion: string;
  flowerType: string;
  imageUrl: string;
  startingPriceCents: number;
  tiers: BouquetTierDTO[];
}

const OCCASION_OPTIONS = [
  { value: 'all', label: 'All Occasions' },
  { value: 'Romantic', label: 'Romantic' },
  { value: 'Sympathy', label: 'Sympathy' },
  { value: 'Birthday', label: 'Birthday' },
  { value: 'Congratulations', label: 'Congratulations' },
  { value: 'Everyday', label: 'Everyday' },
] as const;

const FLOWER_TYPE_OPTIONS = [
  { value: 'all', label: 'All Flower Types' },
  { value: 'Roses', label: 'Roses' },
  { value: 'Lilies', label: 'Lilies' },
  { value: 'Mixed Seasonal', label: 'Mixed Seasonal' },
] as const;

const PRICE_BUDGET_OPTIONS = [
  { value: '', label: 'Any Budget' },
  { value: '250000', label: 'Up to 2,500 ETB' },
  { value: '350000', label: 'Up to 3,500 ETB' },
  { value: '500000', label: 'Up to 5,000 ETB' },
] as const;

let bagSequence = 0;

function createBagItemId(bouquetId: string, tierId: string): string {
  bagSequence += 1;
  return `${bouquetId}-${tierId}-${bagSequence}`;
}

export default function ShopCatalogPage() {
  const router = useRouter();
  const items = useCheckoutStore((s) => s.items);

  const [selectedOccasion, setSelectedOccasion] = useState<string>('all');
  const [selectedFlowerType, setSelectedFlowerType] = useState<string>('all');
  const [maxPriceCents, setMaxPriceCents] = useState<string>('');
  const [selectedTierByBouquet, setSelectedTierByBouquet] = useState<
    Record<string, string>
  >({});

  const [bouquets, setBouquets] = useState<BouquetDTO[]>([]);
  const [resolvedQuery, setResolvedQuery] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [addedSlug, setAddedSlug] = useState<string | null>(null);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedOccasion !== 'all') {
      params.set('occasion', selectedOccasion);
    }
    if (selectedFlowerType !== 'all') {
      params.set('flowerType', selectedFlowerType);
    }
    if (maxPriceCents) {
      params.set('maxPriceCents', maxPriceCents);
    }
    return params.toString();
  }, [selectedOccasion, selectedFlowerType, maxPriceCents]);

  const loading = resolvedQuery !== queryString;

  useEffect(() => {
    const controller = new AbortController();
    const url = queryString ? `/api/bouquets?${queryString}` : '/api/bouquets';

    fetch(url, { signal: controller.signal })
      .then(async (res) => {
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(
            payload?.message ?? 'Unable to load fresh bouquets.'
          );
        }

        const list: BouquetDTO[] = Array.isArray(payload.bouquets)
          ? payload.bouquets
          : [];
        setErrorMsg(null);
        setBouquets(list);
        setResolvedQuery(queryString);
      })
      .catch((err) => {
        if ((err as Error)?.name === 'AbortError') return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to load bouquet catalog.'
        );
        setResolvedQuery(queryString);
      });

    return () => controller.abort();
  }, [queryString]);

  function getActiveTier(bouquet: BouquetDTO): BouquetTierDTO | undefined {
    const chosenId = selectedTierByBouquet[bouquet.id];
    if (chosenId) {
      const found = bouquet.tiers.find((t) => t.id === chosenId);
      if (found) return found;
    }
    return bouquet.tiers[0];
  }

  function handleQuickAddToBag(bouquet: BouquetDTO, tier: BouquetTierDTO) {
    const storeState = useCheckoutStore.getState() as unknown as {
      addItem?: (payload: Record<string, unknown>) => void;
      addToCart?: (payload: Record<string, unknown>) => void;
      setItems?: (
        updater:
          | Array<Record<string, unknown>>
          | ((
              prev: Array<Record<string, unknown>>
            ) => Array<Record<string, unknown>>)
      ) => void;
    };

    const newEntry: Record<string, unknown> = {
      id: createBagItemId(bouquet.id, tier.id),
      bouquetId: bouquet.id,
      bouquetSlug: bouquet.slug,
      bouquetName: bouquet.name,
      name: bouquet.name,
      imageUrl: bouquet.imageUrl,
      tierId: tier.id,
      tierName: tier.tierName,
      stemCount: tier.stemCount,
      unitPriceCents: tier.priceCents,
      priceCents: tier.priceCents,
      quantity: 1,
      addOns: [],
    };

    if (typeof storeState.addItem === 'function') {
      storeState.addItem(newEntry);
    } else if (typeof storeState.addToCart === 'function') {
      storeState.addToCart(newEntry);
    } else if (typeof storeState.setItems === 'function') {
      storeState.setItems((prev) => [...prev, newEntry]);
    }

    setAddedSlug(bouquet.slug);
    setCartOpen(true);
    window.setTimeout(() => {
      setAddedSlug((prev) => (prev === bouquet.slug ? null : prev));
    }, 1800);
  }

  const totalBagCount = items.reduce(
    (sum, item) => sum + (typeof item.quantity === 'number' ? item.quantity : 1),
    0
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      <CutoffBanner />

      <header className="sticky top-0 z-30 border-b border-[#E7E5E4] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="font-serif-editorial text-2xl font-semibold tracking-tight text-[#1E3A2F]"
            >
              Petals &amp; Stem
            </Link>
            <nav className="hidden items-center gap-5 text-xs font-semibold text-[#57534E] sm:flex">
              <Link href="/shop" className="text-[#1E3A2F]">
                Fresh Bouquets
              </Link>
              <Link
                href="/checkout"
                className="transition hover:text-[#1C1917]"
              >
                Gifting Checkout
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition hover:bg-[#F1F3EE]"
            >
              Gift Bag ({totalBagCount})
            </button>
            {totalBagCount > 0 && (
              <button
                type="button"
                onClick={() => router.push('/checkout')}
                className="rounded-lg bg-[#1E3A2F] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#162C23]"
              >
                Checkout
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        <section className="rounded-2xl border border-[#E7E5E4] bg-white p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#1E3A2F]">
                Addis Ababa Cold-Chain Floristry · Harvested Fresh
              </p>
              <h1 className="mt-1 font-serif-editorial text-3xl font-semibold text-[#1C1917] sm:text-4xl">
                Hand-Tied Bouquets for Every Moment
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-[#57534E] sm:text-sm">
                Every arrangement is conditioned in our chilled studio and
                hand-tied to order. Filter by occasion, stem variety, or gift
                budget below.
              </p>
            </div>

            <div className="rounded-xl border border-[#1E3A2F]/20 bg-[#F1F3EE] px-4 py-3 text-[11px] leading-relaxed text-[#1E3A2F] lg:max-w-xs">
              <span className="font-bold">Freshness &amp; Bloom Guarantee:</span>{' '}
              If a seasonal stem is unavailable at morning harvest, our lead
              florist substitutes an equal-or-higher value bloom in the same
              color palette.
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#E7E5E4] pt-5">
            {OCCASION_OPTIONS.map((opt) => {
              const active = selectedOccasion === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedOccasion(opt.value)}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#1E3A2F] text-white'
                      : 'border border-[#E7E5E4] bg-[#FAF8F5] text-[#57534E] hover:border-[#1E3A2F]/40 hover:text-[#1C1917]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="filter-flower-type"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E]"
              >
                Flower Variety
              </label>
              <select
                id="filter-flower-type"
                value={selectedFlowerType}
                onChange={(e) => setSelectedFlowerType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 text-xs font-medium text-[#1C1917]"
              >
                {FLOWER_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-max-budget"
                className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E]"
              >
                Gift Budget
              </label>
              <select
                id="filter-max-budget"
                value={maxPriceCents}
                onChange={(e) => setMaxPriceCents(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 text-xs font-medium text-[#1C1917]"
              >
                {PRICE_BUDGET_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end justify-between sm:justify-end">
              {(selectedOccasion !== 'all' ||
                selectedFlowerType !== 'all' ||
                maxPriceCents !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOccasion('all');
                    setSelectedFlowerType('all');
                    setMaxPriceCents('');
                  }}
                  className="rounded-lg border border-[#E7E5E4] bg-white px-3.5 py-2 text-xs font-semibold text-[#C85A32] transition hover:bg-orange-50"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        </section>

        {errorMsg && (
          <div className="rounded-xl border border-[#C85A32]/40 bg-orange-50 px-4 py-3 text-xs font-semibold text-[#C85A32]">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div
                key={idx}
                className="h-96 animate-pulse rounded-2xl border border-[#E7E5E4] bg-white p-5"
              />
            ))}
          </div>
        ) : bouquets.length === 0 ? (
          <div className="space-y-3 rounded-2xl border border-[#E7E5E4] bg-white p-12 text-center">
            <h2 className="font-serif-editorial text-2xl font-semibold text-[#1C1917]">
              No arrangements match these filters
            </h2>
            <p className="mx-auto max-w-md text-xs leading-relaxed text-[#57534E]">
              Try clearing your occasion, flower variety, or price limit to view
              all fresh stems currently available in the cooler.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedOccasion('all');
                setSelectedFlowerType('all');
                setMaxPriceCents('');
              }}
              className="rounded-lg bg-[#1E3A2F] px-4 py-2 text-xs font-semibold text-white"
            >
              Show All Bouquets
            </button>
          </div>
        ) : (
          <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {bouquets.map((bouquet) => {
              const activeTier = getActiveTier(bouquet);

              return (
                <article
                  key={bouquet.id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white transition hover:border-[#1E3A2F]/40"
                >
                  <div>
                    <Link
                      href={`/bouquets/${encodeURIComponent(bouquet.slug)}`}
                      className="relative block aspect-4/3 w-full overflow-hidden bg-[#F1F3EE]"
                    >
                      <Image
                        src={bouquet.imageUrl}
                        alt={bouquet.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="h-full w-full object-cover transition duration-300 hover:scale-105"
                      />
                      <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1E3A2F] shadow-sm">
                          {bouquet.occasion}
                        </span>
                        <span className="rounded-full bg-[#1C1917]/80 px-2.5 py-1 text-[10px] font-medium text-white">
                          {bouquet.flowerType}
                        </span>
                      </div>
                    </Link>

                    <div className="p-5 pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/bouquets/${encodeURIComponent(bouquet.slug)}`}
                          className="font-serif-editorial text-xl font-semibold text-[#1C1917] hover:text-[#1E3A2F]"
                        >
                          {bouquet.name}
                        </Link>
                        {activeTier && (
                          <span className="shrink-0 text-sm font-bold tabular-nums text-[#1E3A2F]">
                            {formatMoney(activeTier.priceCents, 'ETB')}
                          </span>
                        )}
                      </div>

                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#57534E]">
                        {bouquet.description}
                      </p>

                      {bouquet.tiers.length > 0 && (
                        <div className="mt-4">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
                            Select Size Tier
                          </p>
                          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                            {bouquet.tiers.map((tier) => {
                              const isSelected = activeTier?.id === tier.id;
                              return (
                                <button
                                  key={tier.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedTierByBouquet((prev) => ({
                                      ...prev,
                                      [bouquet.id]: tier.id,
                                    }))
                                  }
                                  className={`rounded-lg border px-2 py-1.5 text-left transition ${
                                    isSelected
                                      ? 'border-[#1E3A2F] bg-[#F1F3EE] text-[#1E3A2F]'
                                      : 'border-[#E7E5E4] bg-[#FAF8F5] text-[#57534E] hover:border-[#1E3A2F]/30'
                                  }`}
                                >
                                  <span className="block text-[11px] font-bold">
                                    {tier.tierName}
                                  </span>
                                  <span className="block text-[10px]">
                                    {tier.stemCount} stems
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          {activeTier?.description && (
                            <p className="mt-1.5 text-[11px] text-[#57534E]">
                              {activeTier.description}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 border-t border-[#E7E5E4] bg-[#FAF8F5]/60 p-4">
                    <Link
                      href={`/bouquets/${encodeURIComponent(bouquet.slug)}`}
                      className="rounded-lg border border-[#E7E5E4] bg-white px-3 py-2 text-xs font-semibold text-[#1C1917] transition hover:bg-[#F1F3EE]"
                    >
                      Customize
                    </Link>

                    {activeTier && (
                      <button
                        type="button"
                        onClick={() =>
                          handleQuickAddToBag(bouquet, activeTier)
                        }
                        className="flex-1 rounded-lg bg-[#1E3A2F] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#162C23]"
                      >
                        {addedSlug === bouquet.slug
                          ? 'Added to Gift Bag'
                          : `Add ${activeTier.tierName} · ${formatMoney(activeTier.priceCents, 'ETB')}`}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  );
}