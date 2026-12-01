'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatMoney } from '@/lib/money';
import { useCheckoutStore } from '@/store/checkoutStore';

export interface BouquetTier {
  id: string;
  tierName: 'Standard' | 'Deluxe' | 'Premium' | string;
  stemCount: number;
  priceCents: number;
  description: string;
}

export interface BouquetAddOn {
  id: string;
  name: string;
  category: 'VASE' | 'GIFT' | 'CARD' | string;
  priceCents: number;
}

interface TierAndAddonSelectorProps {
  bouquetId: string;
  bouquetSlug: string;
  bouquetName: string;
  bouquetImageUrl: string;
  tiers: BouquetTier[];
  addOns: BouquetAddOn[];
  currency?: string;
}

export function TierAndAddonSelector({
  bouquetId,
  bouquetSlug,
  bouquetName,
  bouquetImageUrl,
  tiers,
  addOns,
  currency = 'ETB',
}: TierAndAddonSelectorProps) {
  const router = useRouter();
  const addOrUpdateItem = useCheckoutStore((s) => s.addOrUpdateItem);

  const [selectedTierId, setSelectedTierId] = useState<string>(tiers[0]?.id ?? '');
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState<number>(1);

  const activeTier = tiers.find((t) => t.id === selectedTierId) ?? tiers[0];

  const chosenAddOns = addOns.filter((a) => selectedAddOnIds.includes(a.id));
  const addOnsUnitCents = chosenAddOns.reduce((sum, item) => sum + item.priceCents, 0);
  const unitTotalCents = (activeTier?.priceCents ?? 0) + addOnsUnitCents;
  const grandTotalCents = unitTotalCents * quantity;

  function toggleAddOn(addOnId: string) {
    setSelectedAddOnIds((prev) =>
      prev.includes(addOnId) ? prev.filter((id) => id !== addOnId) : [...prev, addOnId]
    );
  }

  function handleContinueToCheckout() {
    if (!activeTier) return;

    const sortedAddOnIds = [...selectedAddOnIds].sort().join('_');
    const lineItemId = `${bouquetId}__${activeTier.id}__${sortedAddOnIds || 'none'}`;

    addOrUpdateItem({
      id: lineItemId,
      bouquetId,
      slug: bouquetSlug,
      name: bouquetName,
      imageUrl: bouquetImageUrl,
      tierId: activeTier.id,
      tierName: activeTier.tierName,
      stemCount: activeTier.stemCount,
      unitPriceCents: activeTier.priceCents,
      addOns: chosenAddOns.map((a) => ({
        id: a.id,
        name: a.name,
        priceCents: a.priceCents,
      })),
      quantity,
    });

    router.push('/checkout');
  }

  return (
    <div className="space-y-7">
      {/* Step 1: Size Tier Selector */}
      <div>
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#1C1917]">
            1. Select Bouquet Size
          </h2>
          <span className="text-xs text-[#57534E]">Fresh stems cut to order</span>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {tiers.map((tier) => {
            const isSelected = tier.id === activeTier?.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setSelectedTierId(tier.id)}
                className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? 'border-[#1E3A2F] bg-[#F1F3EE] ring-1 ring-[#1E3A2F]'
                    : 'border-[#E7E5E4] bg-white hover:border-[#1E3A2F]/50'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#1C1917]">{tier.tierName}</span>
                    <span className="rounded border border-[#E7E5E4] bg-white px-2 py-0.5 text-xs font-medium text-[#1E3A2F]">
                      {tier.stemCount} stems
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
                    {tier.description}
                  </p>
                </div>

                <p className="mt-3 text-sm font-semibold tabular-nums text-[#1C1917]">
                  {formatMoney(tier.priceCents, currency)}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Vase & Gift Add-Ons */}
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#1C1917]">
          2. Add Vase or Gift Extras
        </h2>

        <div className="mt-3 space-y-2.5">
          {addOns.map((addOn) => {
            const checked = selectedAddOnIds.includes(addOn.id);
            return (
              <label
                key={addOn.id}
                className={`flex cursor-pointer items-center justify-between rounded-xl border p-3.5 transition ${
                  checked
                    ? 'border-[#1E3A2F] bg-[#F1F3EE]/70'
                    : 'border-[#E7E5E4] bg-white hover:bg-[#FAF8F5]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleAddOn(addOn.id)}
                    className="h-4 w-4 rounded accent-[#1E3A2F]"
                  />
                  <div>
                    <span className="text-sm font-medium text-[#1C1917]">{addOn.name}</span>
                    <span className="ml-2 rounded border border-[#E7E5E4] bg-[#FAF8F5] px-2 py-0.5 text-[11px] font-medium text-[#57534E]">
                      {addOn.category}
                    </span>
                  </div>
                </div>

                <span className="text-sm font-semibold tabular-nums text-[#1C1917]">
                  +{formatMoney(addOn.priceCents, currency)}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Step 3: Quantity & Continue to Checkout */}
      <div className="rounded-xl border border-[#E7E5E4] bg-white p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#57534E]">Quantity</p>
            <div className="mt-1.5 inline-flex items-center rounded-lg border border-[#E7E5E4] bg-[#FAF8F5]">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="px-3 py-1.5 text-sm font-semibold text-[#1C1917] hover:bg-[#F1F3EE]"
              >
                −
              </button>
              <span className="min-w-10 text-center text-sm font-semibold tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(25, q + 1))}
                aria-label="Increase quantity"
                className="px-3 py-1.5 text-sm font-semibold text-[#1C1917] hover:bg-[#F1F3EE]"
              >
                +
              </button>
            </div>
          </div>

          <div className="text-right">
            <p className="text-xs font-medium text-[#57534E]">Arrangement Subtotal</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-[#1C1917]">
              {formatMoney(grandTotalCents, currency)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleContinueToCheckout}
          className="mt-4 w-full rounded-lg bg-[#1E3A2F] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#142820]"
        >
          Continue to Checkout — {formatMoney(grandTotalCents, currency)}
        </button>
      </div>
    </div>
  );
}