'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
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

interface BouquetAddOnDTO {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceCents: number;
}

interface BouquetDetailDTO {
  id: string;
  slug: string;
  name: string;
  description: string;
  occasion: string;
  flowerType: string;
  imageUrl: string;
  careInstructions?: string | null;
  tiers: BouquetTierDTO[];
  addOns?: BouquetAddOnDTO[];
}

const DEFAULT_ADDONS: BouquetAddOnDTO[] = [
  {
    id: 'addon-glass-vase',
    code: 'GLASS_VASE',
    name: 'Clear Cylinder Glass Vase',
    description: 'Hand-blown heavy glass vase sized to this stem count.',
    priceCents: 65000,
  },
  {
    id: 'addon-chocolates',
    code: 'ARTISAN_CHOCOLATES',
    name: 'Addis Artisan Dark Chocolate Box (12 pc)',
    description: 'Single-origin Ethiopian cacao truffles.',
    priceCents: 85000,
  },
  {
    id: 'addon-keepsake-card',
    code: 'WAX_SEAL_CARD',
    name: 'Gold Wax-Sealed Linen Enclosure Card',
    description: 'Upgraded heavy cotton card stock with hand-pressed seal.',
    priceCents: 15000,
  },
];

let pdpBagSequence = 0;

function createPdpBagItemId(bouquetId: string, tierId: string): string {
  pdpBagSequence += 1;
  return `${bouquetId}-${tierId}-pdp-${pdpBagSequence}`;
}

export default function BouquetDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = typeof params?.slug === 'string' ? params.slug : '';

  const items = useCheckoutStore((s) => s.items);

  const [bouquet, setBouquet] = useState<BouquetDetailDTO | null>(null);
  const [resolvedSlug, setResolvedSlug] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedTierId, setSelectedTierId] = useState<string>('');
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState<number>(1);
  const [giftNote, setGiftNote] = useState<string>('');
  const [senderSignature, setSenderSignature] = useState<string>('');
  const [isAnonymousGift, setIsAnonymousGift] = useState<boolean>(false);

  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [justAdded, setJustAdded] = useState<boolean>(false);

  const loading = Boolean(slug) && resolvedSlug !== slug;

  useEffect(() => {
    if (!slug) return;
    const controller = new AbortController();

    fetch(`/api/bouquets/${encodeURIComponent(slug)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const payload = await res.json();
        if (!res.ok) {
          throw new Error(
            payload?.message ?? 'Unable to load bouquet details.'
          );
        }

        const detail: BouquetDetailDTO | null =
          payload?.bouquet ?? (payload?.id ? payload : null);

        if (!detail) {
          throw new Error('Bouquet arrangement not found.');
        }

        setErrorMsg(null);
        setBouquet(detail);
        setResolvedSlug(slug);
      })
      .catch((err) => {
        if ((err as Error)?.name === 'AbortError') return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to load bouquet arrangement.'
        );
        setResolvedSlug(slug);
      });

    return () => controller.abort();
  }, [slug]);

  const activeTier = useMemo(() => {
    if (!bouquet || bouquet.tiers.length === 0) return undefined;
    if (selectedTierId) {
      const match = bouquet.tiers.find((t) => t.id === selectedTierId);
      if (match) return match;
    }
    return bouquet.tiers[0];
  }, [bouquet, selectedTierId]);

  const availableAddOns = useMemo(() => {
    if (bouquet?.addOns && bouquet.addOns.length > 0) {
      return bouquet.addOns;
    }
    return DEFAULT_ADDONS;
  }, [bouquet]);

  const selectedAddOns = useMemo(
    () => availableAddOns.filter((a) => selectedAddonIds.includes(a.id)),
    [availableAddOns, selectedAddonIds]
  );

  const unitTotalCents = useMemo(() => {
    const tierPrice = activeTier?.priceCents ?? 0;
    const addonsPrice = selectedAddOns.reduce(
      (sum, addon) => sum + addon.priceCents,
      0
    );
    return tierPrice + addonsPrice;
  }, [activeTier, selectedAddOns]);

  const lineTotalCents = unitTotalCents * quantity;

  function toggleAddon(addonId: string) {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId)
        ? prev.filter((id) => id !== addonId)
        : [...prev, addonId]
    );
  }

  function handleAddToGiftBag() {
    if (!bouquet || !activeTier) return;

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
      setGiftMessage?: (msg: string) => void;
      setIsAnonymousGift?: (anon: boolean) => void;
    };

    const newEntry: Record<string, unknown> = {
      id: createPdpBagItemId(bouquet.id, activeTier.id),
      bouquetId: bouquet.id,
      bouquetSlug: bouquet.slug,
      bouquetName: bouquet.name,
      name: bouquet.name,
      imageUrl: bouquet.imageUrl,
      tierId: activeTier.id,
      tierName: activeTier.tierName,
      stemCount: activeTier.stemCount,
      unitPriceCents: unitTotalCents,
      priceCents: unitTotalCents,
      quantity,
      addOns: selectedAddOns.map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
        priceCents: a.priceCents,
      })),
      giftNote: giftNote.trim() || undefined,
      isAnonymousGift,
    };

    if (typeof storeState.addItem === 'function') {
      storeState.addItem(newEntry);
    } else if (typeof storeState.addToCart === 'function') {
      storeState.addToCart(newEntry);
    } else if (typeof storeState.setItems === 'function') {
      storeState.setItems((prev) => [...prev, newEntry]);
    }

    if (giftNote.trim() && typeof storeState.setGiftMessage === 'function') {
      storeState.setGiftMessage(giftNote.trim());
    }
    if (typeof storeState.setIsAnonymousGift === 'function') {
      storeState.setIsAnonymousGift(isAnonymousGift);
    }

    setJustAdded(true);
    setCartOpen(true);
    window.setTimeout(() => {
      setJustAdded(false);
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
              href="/shop"
              className="font-serif-editorial text-2xl font-semibold tracking-tight text-[#1E3A2F]"
            >
              Petals &amp; Stem
            </Link>
            <nav className="hidden items-center gap-5 text-xs font-semibold text-[#57534E] sm:flex">
              <Link href="/shop" className="transition hover:text-[#1C1917]">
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

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <Link
            href="/shop"
            className="text-xs font-semibold text-[#57534E] transition hover:text-[#1E3A2F]"
          >
            &larr; Back to All Fresh Bouquets
          </Link>
        </div>

        {loading ? (
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="h-115 animate-pulse rounded-2xl border border-[#E7E5E4] bg-white lg:col-span-6" />
            <div className="h-115 animate-pulse rounded-2xl border border-[#E7E5E4] bg-white lg:col-span-6" />
          </div>
        ) : errorMsg || !bouquet ? (
          <div className="space-y-3 rounded-2xl border border-[#E7E5E4] bg-white p-12 text-center">
            <h1 className="font-serif-editorial text-2xl font-semibold text-[#1C1917]">
              Arrangement Unavailable
            </h1>
            <p className="mx-auto max-w-md text-xs text-[#57534E]">
              {errorMsg ?? 'This bouquet arrangement could not be found.'}
            </p>
            <Link
              href="/shop"
              className="inline-block rounded-lg bg-[#1E3A2F] px-4 py-2 text-xs font-semibold text-white"
            >
              Browse Available Bouquets
            </Link>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            {/* Left Column: Hero Photo, Stem Recipe & Cold-Chain Guarantee */}
            <div className="space-y-6 lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-[#E7E5E4] bg-white">
                <div className="relative aspect-4/3 w-full bg-[#F1F3EE]">
                  <Image
                    src={bouquet.imageUrl}
                    alt={bouquet.name}
                    fill
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    priority
                    className="object-cover"
                  />
                  <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                    <span className="rounded-full bg-white/95 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1E3A2F] shadow-sm">
                      {bouquet.occasion}
                    </span>
                    <span className="rounded-full bg-[#1C1917]/80 px-3 py-1 text-[10px] font-medium text-white">
                      {bouquet.flowerType}
                    </span>
                  </div>
                </div>

                <div className="border-t border-[#E7E5E4] bg-[#F1F3EE] p-4 text-xs leading-relaxed text-[#1E3A2F]">
                  <span className="font-bold">
                    Cold-Chain Freshness &amp; Equal-Value Substitution Policy:
                  </span>{' '}
                  Conditioned at 4°C in our Addis Ababa studio and hydrated in
                  transit. If a specific stem variety sells out from morning
                  harvest, our florist substitutes an equal-or-higher value
                  bloom in the exact same palette.
                </div>
              </div>

              {/* Stem Composition Breakdown */}
              {activeTier && activeTier.recipes.length > 0 && (
                <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5">
                  <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-3">
                    <h2 className="font-serif-editorial text-lg font-semibold text-[#1C1917]">
                      Stem Recipe ({activeTier.tierName} ·{' '}
                      {activeTier.stemCount} Stems)
                    </h2>
                    <span className="text-[11px] font-semibold text-[#1E3A2F]">
                      Hand-Tied to Order
                    </span>
                  </div>
                  <ul className="mt-3 divide-y divide-[#E7E5E4] text-xs">
                    {activeTier.recipes.map((recipe) => (
                      <li
                        key={recipe.stemSkuId}
                        className="flex items-center justify-between py-2"
                      >
                        <div>
                          <span className="font-semibold text-[#1C1917]">
                            {recipe.stemName}
                          </span>{' '}
                          <span className="text-[11px] text-[#57534E]">
                            ({recipe.color})
                          </span>
                        </div>
                        <span className="font-mono text-xs font-bold text-[#1E3A2F]">
                          {recipe.stemsRequired} stems
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {bouquet.careInstructions && (
                <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 text-xs leading-relaxed text-[#57534E]">
                  <h2 className="font-serif-editorial text-base font-semibold text-[#1C1917]">
                    Vase Care in Addis Ababa Climate
                  </h2>
                  <p className="mt-1.5">{bouquet.careInstructions}</p>
                </section>
              )}
            </div>

            {/* Right Column: Configuration, Add-Ons, Live Gift Card & Add to Bag */}
            <div className="space-y-6 rounded-2xl border border-[#E7E5E4] bg-white p-6 sm:p-8 lg:col-span-6">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#1E3A2F]">
                  Same-Day Addis Ababa Delivery · 2:00 PM EAT Cut-Off
                </p>
                <h1 className="mt-1 font-serif-editorial text-3xl font-semibold text-[#1C1917]">
                  {bouquet.name}
                </h1>
                {activeTier && (
                  <p className="mt-2 text-2xl font-bold tabular-nums text-[#1E3A2F]">
                    {formatMoney(unitTotalCents, 'ETB')}
                    <span className="ml-2 text-xs font-normal text-[#57534E]">
                      ({activeTier.tierName} · {activeTier.stemCount} stems)
                    </span>
                  </p>
                )}
                <p className="mt-3 text-xs leading-relaxed text-[#57534E] sm:text-sm">
                  {bouquet.description}
                </p>
              </div>

              {/* 1. Size Tier Selection */}
              {bouquet.tiers.length > 0 && (
                <div className="border-t border-[#E7E5E4] pt-5">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#1C1917]">
                    1. Choose Bouquet Size Tier
                  </label>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                    {bouquet.tiers.map((tier) => {
                      const isSelected = activeTier?.id === tier.id;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => setSelectedTierId(tier.id)}
                          className={`rounded-xl border p-3 text-left transition ${
                            isSelected
                              ? 'border-[#1E3A2F] bg-[#F1F3EE] text-[#1E3A2F]'
                              : 'border-[#E7E5E4] bg-[#FAF8F5] text-[#1C1917] hover:border-[#1E3A2F]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold">
                              {tier.tierName}
                            </span>
                            <span className="text-[11px] font-semibold">
                              {tier.stemCount} stems
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-bold tabular-nums">
                            {formatMoney(tier.priceCents, 'ETB')}
                          </p>
                          {tier.description && (
                            <p className="mt-1 line-clamp-2 text-[10px] text-[#57534E]">
                              {tier.description}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2. Optional Gift Add-Ons */}
              <div className="border-t border-[#E7E5E4] pt-5">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#1C1917]">
                  2. Optional Gift Add-Ons
                </label>
                <div className="mt-2.5 space-y-2">
                  {availableAddOns.map((addon) => {
                    const checked = selectedAddonIds.includes(addon.id);
                    return (
                      <label
                        key={addon.id}
                        className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3 transition ${
                          checked
                            ? 'border-[#1E3A2F] bg-[#F1F3EE]/70'
                            : 'border-[#E7E5E4] bg-[#FAF8F5] hover:border-[#1E3A2F]/30'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAddon(addon.id)}
                            className="mt-0.5 h-4 w-4 rounded border-[#E7E5E4] accent-[#1E3A2F]"
                          />
                          <div>
                            <p className="text-xs font-semibold text-[#1C1917]">
                              {addon.name}
                            </p>
                            {addon.description && (
                              <p className="text-[11px] text-[#57534E]">
                                {addon.description}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="shrink-0 text-xs font-bold tabular-nums text-[#1E3A2F]">
                          +{formatMoney(addon.priceCents, 'ETB')}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* 3. Complimentary Gift Card Note + Live Preview */}
              <div className="border-t border-[#E7E5E4] pt-5 space-y-3">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="pdp-gift-note"
                    className="text-xs font-bold uppercase tracking-wider text-[#1C1917]"
                  >
                    3. Complimentary Gift Card Note
                  </label>
                  <span className="text-[11px] tabular-nums text-[#57534E]">
                    {giftNote.length}/200
                  </span>
                </div>

                <textarea
                  id="pdp-gift-note"
                  rows={3}
                  maxLength={200}
                  value={giftNote}
                  onChange={(e) => setGiftNote(e.target.value)}
                  placeholder="Write your message for the printed enclosure card..."
                  className="w-full rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2.5 text-xs text-[#1C1917] placeholder:text-[#57534E]/70 focus:border-[#1E3A2F] focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    maxLength={60}
                    disabled={isAnonymousGift}
                    value={senderSignature}
                    onChange={(e) => setSenderSignature(e.target.value)}
                    placeholder="Card signature (e.g., Bereket)"
                    className="min-w-50 flex-1 rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-1.5 text-xs text-[#1C1917] disabled:opacity-50"
                  />

                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#1C1917]">
                    <input
                      type="checkbox"
                      checked={isAnonymousGift}
                      onChange={(e) => setIsAnonymousGift(e.target.checked)}
                      className="h-4 w-4 rounded border-[#E7E5E4] accent-[#1E3A2F]"
                    />
                    <span>Send anonymously (hide sender on card)</span>
                  </label>
                </div>

                {/* Live Enclosure Card Preview */}
                <div className="rounded-xl border border-dashed border-[#1E3A2F]/40 bg-[#FAF8F5] p-4 text-center">
                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#1E3A2F]">
                    Printed Enclosure Card Preview
                  </p>
                  <p className="mt-2 font-serif-editorial text-sm italic text-[#1C1917]">
                    {giftNote.trim()
                      ? `“${giftNote.trim()}”`
                      : '“Wishing you joy and fresh blooms today.”'}
                  </p>
                  <p className="mt-2 text-[11px] font-semibold text-[#1E3A2F]">
                    {isAnonymousGift
                      ? '— From a secret admirer'
                      : senderSignature.trim()
                        ? `— ${senderSignature.trim()}`
                        : '— Your signature'}
                  </p>
                </div>
              </div>

              {/* Quantity & Add to Gift Bag CTA */}
              <div className="flex flex-wrap items-center gap-3 border-t border-[#E7E5E4] pt-5">
                <div className="flex items-center rounded-xl border border-[#E7E5E4] bg-[#FAF8F5]">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="px-3 py-2.5 text-xs font-bold text-[#1C1917] hover:text-[#1E3A2F]"
                  >
                    &minus;
                  </button>
                  <span className="min-w-8 text-center text-xs font-bold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    className="px-3 py-2.5 text-xs font-bold text-[#1C1917] hover:text-[#1E3A2F]"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!activeTier}
                  onClick={handleAddToGiftBag}
                  className="flex-1 rounded-xl bg-[#1E3A2F] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#162C23] disabled:opacity-50"
                >
                  {justAdded
                    ? 'Added to Gift Bag'
                    : `Add to Gift Bag · ${formatMoney(lineTotalCents, 'ETB')}`}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  );
}