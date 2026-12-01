import Link from 'next/link';
import Image from 'next/image';
import {
  TierAndAddonSelector,
  type BouquetAddOn,
  type BouquetTier,
} from '@/components/storefront/TierAndAddonSelector';
import { formatMoney } from '@/lib/money';

export const instant = false;

interface BouquetDetailData {
  id: string;
  slug: string;
  name: string;
  occasion: string;
  primaryFlowerType: string;
  description: string;
  imageUrl: string;
  isSameDayEligible: boolean;
  allowSubstitution: boolean;
  tiers: BouquetTier[];
}

const SAMPLE_BOUQUETS: Record<string, BouquetDetailData> = {
  'velvet-crimson-roses': {
    id: '1',
    slug: 'velvet-crimson-roses',
    name: 'Velvet Crimson Roses',
    occasion: 'Romantic',
    primaryFlowerType: 'Roses',
    description:
      'Hand-tied farm-fresh crimson roses accented with lush seasonal foliage and wrapped in breathable botanical paper.',
    imageUrl:
      'https://images.unsplash.com/photo-1518895949257-7621c3c786d7?auto=format&fit=crop&w=1000&q=80',
    isSameDayEligible: true,
    allowSubstitution: true,
    tiers: [
      {
        id: 't-std',
        tierName: 'Standard',
        stemCount: 12,
        priceCents: 240000,
        description: 'Classic dozen stems with fresh greens.',
      },
      {
        id: 't-dlx',
        tierName: 'Deluxe',
        stemCount: 18,
        priceCents: 340000,
        description: 'Fuller volume with layered blooms.',
      },
      {
        id: 't-prm',
        tierName: 'Premium',
        stemCount: 24,
        priceCents: 450000,
        description: 'Statement two-dozen arrangement.',
      },
    ],
  },
  'sunlit-meadow-mix': {
    id: '2',
    slug: 'sunlit-meadow-mix',
    name: 'Sunlit Meadow Mix',
    occasion: 'Birthday',
    primaryFlowerType: 'Mixed Seasonal',
    description:
      'Bright, cheerful seasonal stems selected each morning for a vibrant, sunlit gift presentation.',
    imageUrl:
      'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1000&q=80',
    isSameDayEligible: true,
    allowSubstitution: true,
    tiers: [
      {
        id: 'm-std',
        tierName: 'Standard',
        stemCount: 14,
        priceCents: 195000,
        description: 'Bright everyday bunch.',
      },
      {
        id: 'm-dlx',
        tierName: 'Deluxe',
        stemCount: 22,
        priceCents: 285000,
        description: 'Generous mixed seasonal stems.',
      },
      {
        id: 'm-prm',
        tierName: 'Premium',
        stemCount: 30,
        priceCents: 370000,
        description: 'Abundant celebratory bouquet.',
      },
    ],
  },
};

const ADD_ONS: BouquetAddOn[] = [
  {
    id: 'addon-vase',
    name: 'Clear Glass Cylinder Vase',
    category: 'VASE',
    priceCents: 65000,
  },
  {
    id: 'addon-choco',
    name: 'Artisan Gift Chocolates',
    category: 'GIFT',
    priceCents: 55000,
  },
  {
    id: 'addon-card',
    name: 'Printed Gift Enclosure Card',
    category: 'CARD',
    priceCents: 15000,
  },
];

export default async function BouquetDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const bouquet =
    SAMPLE_BOUQUETS[slug] ?? SAMPLE_BOUQUETS['velvet-crimson-roses'];

  const startingPrice = bouquet.tiers[0]?.priceCents ?? 0;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <Link
          href="/shop"
          className="text-sm font-medium text-[#57534E] transition hover:text-[#1C1917]"
        >
          ← Back to Catalog
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Bouquet Photo & Care/Substitution Notes */}
        <div className="space-y-5 lg:col-span-6">
          <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-[#E7E5E4] bg-[#F1F3EE]">
            <Image
              src={bouquet.imageUrl}
              alt={bouquet.name}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="h-full w-full object-cover"
            />
            {bouquet.isSameDayEligible && (
              <span className="absolute left-4 top-4 rounded-full bg-[#FAF8F5]/95 px-3 py-1 text-xs font-semibold text-[#1E3A2F]">
                Same-Day Eligible
              </span>
            )}
          </div>

          <div className="rounded-xl border border-[#E7E5E4] bg-white p-4 text-xs leading-relaxed text-[#57534E]">
            <p className="font-semibold text-[#1C1917]">
              Freshness &amp; Substitution Policy
            </p>
            <p className="mt-1">
              {bouquet.allowSubstitution
                ? 'If an exact stem or secondary accent is out of stock, our florist substitutes blooms of equal or greater value while keeping your chosen palette and tier size.'
                : 'Prepared with exact listed stems subject to daily harvest availability.'}
            </p>
          </div>
        </div>

        {/* Right: Bouquet Summary + Tier & Add-On Selector */}
        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1E3A2F]">
              {bouquet.occasion} · {bouquet.primaryFlowerType}
            </p>
            <h1 className="mt-1 text-3xl font-semibold text-[#1C1917] sm:text-4xl">
              {bouquet.name}
            </h1>
            <p className="mt-2 text-base font-semibold tabular-nums text-[#1C1917]">
              Starting at {formatMoney(startingPrice)}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
              {bouquet.description}
            </p>

            <hr className="my-6 border-[#E7E5E4]" />

            <TierAndAddonSelector
               bouquetId={bouquet.id}
               bouquetSlug={bouquet.slug}
               bouquetName={bouquet.name}
               bouquetImageUrl={bouquet.imageUrl}
               tiers={bouquet.tiers}
                addOns={ADD_ONS}
                />
          </div>
        </div>
      </div>
    </main>
  );
}