'use client';

import { useMemo, useState } from 'react';
import { BouquetCard, type BouquetItem } from '@/components/storefront/BouquetCard';

const CATALOG: BouquetItem[] = [
  {
    id: '1',
    slug: 'velvet-crimson-roses',
    name: 'Velvet Crimson Roses',
    occasion: 'Romantic',
    primaryFlowerType: 'Roses',
    imageUrl: 'https://images.unsplash.com/photo-1518895949257-7621c3c786d7?auto=format&fit=crop&w=800&q=80',
    isSameDayEligible: true,
    startingPriceCents: 240000,
  },
  {
    id: '2',
    slug: 'sunlit-meadow-mix',
    name: 'Sunlit Meadow Mix',
    occasion: 'Birthday',
    primaryFlowerType: 'Mixed Seasonal',
    imageUrl: 'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=800&q=80',
    isSameDayEligible: true,
    startingPriceCents: 195000,
  },
  {
    id: '3',
    slug: 'serene-white-lilies',
    name: 'Serene White Lilies',
    occasion: 'Sympathy',
    primaryFlowerType: 'Lilies',
    imageUrl: 'https://images.unsplash.com/photo-1563241527-3004b7be0ffd?auto=format&fit=crop&w=800&q=80',
    isSameDayEligible: false,
    startingPriceCents: 280000,
  },
  {
    id: '4',
    slug: 'blush-garden-peonies',
    name: 'Blush Garden Blooms',
    occasion: 'Congratulations',
    primaryFlowerType: 'Mixed Seasonal',
    imageUrl: 'https://images.unsplash.com/photo-1526047932273-341f2a7631f9?auto=format&fit=crop&w=800&q=80',
    isSameDayEligible: true,
    startingPriceCents: 220000,
  },
];

const OCCASION_TABS = ['All', 'Romantic', 'Birthday', 'Sympathy', 'Congratulations'];

export default function ShopPage() {
  const [selectedOccasion, setSelectedOccasion] = useState<string>('All');
  const [sameDayOnly, setSameDayOnly] = useState<boolean>(false);

  const filteredBouquets = useMemo(() => {
    return CATALOG.filter((item) => {
      const matchesOccasion =
        selectedOccasion === 'All' || item.occasion === selectedOccasion;
      const matchesSameDay = !sameDayOnly || item.isSameDayEligible;
      return matchesOccasion && matchesSameDay;
    });
  }, [selectedOccasion, sameDayOnly]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E7E5E4] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-4xl font-semibold text-[#1C1917]">Flower Catalog</h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Select an arrangement to choose size tiers, add-ons, and your delivery time slot.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E7E5E4] bg-white px-3.5 py-2 text-sm font-medium text-[#1C1917]">
          <input
            type="checkbox"
            checked={sameDayOnly}
            onChange={(e) => setSameDayOnly(e.target.checked)}
            className="h-4 w-4 accent-[#1E3A2F]"
          />
          Same-Day Eligible Only
        </label>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {OCCASION_TABS.map((tab) => {
          const active = selectedOccasion === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setSelectedOccasion(tab)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                active
                  ? 'bg-[#1E3A2F] text-white'
                  : 'border border-[#E7E5E4] bg-white text-[#1C1917] hover:bg-[#F1F3EE]'
              }`}
            >
              {tab}
            </button>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filteredBouquets.map((bouquet) => (
          <BouquetCard key={bouquet.id} bouquet={bouquet} />
        ))}
      </div>
    </main>
  );
}