import Link from 'next/link';
import Image from 'next/image';
import { BouquetCard, type BouquetItem } from '@/components/storefront/BouquetCard';

const FEATURED_BOUQUETS: BouquetItem[] = [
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
];

const OCCASIONS = ['All', 'Romantic', 'Birthday', 'Sympathy', 'Congratulations'];

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Split Hero */}
      <section className="grid items-center gap-8 rounded-2xl border border-[#E7E5E4] bg-white p-6 md:grid-cols-12 md:p-10">
        <div className="md:col-span-6">
          <span className="inline-block rounded-full bg-[#F1F3EE] px-3 py-1 text-xs font-semibold text-[#1E3A2F]">
            Fresh Morning Harvest · Scheduled Delivery
          </span>
          <h1 className="mt-4 text-4xl font-semibold leading-tight text-[#1C1917] sm:text-5xl">
            Hand-tied blooms, delivered when it matters most.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#57534E]">
            Choose your bouquet tier, add a personal gift note, pick a delivery time slot, and pay online for smooth doorstep handoff.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/shop"
              className="rounded-lg bg-[#1E3A2F] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#142820]"
            >
              Shop All Bouquets
            </Link>
            <Link
              href="/shop?sameDay=true"
              className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-5 py-3 text-sm font-semibold text-[#1C1917] transition hover:bg-[#F1F3EE]"
            >
              Same-Day Eligible
            </Link>
          </div>
        </div>

        <div className="md:col-span-6">
          <div className="aspect-[4/3] overflow-hidden rounded-xl bg-[#F1F3EE]">
            <Image
              src="https://images.unsplash.com/photo-1487530811168-8805070ca8a1?auto=format&fit=crop&w=1000&q=80"
              alt="Hand-tied floral bouquet"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Occasion Strip */}
      <section className="mt-10 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold text-[#1C1917]">Shop by Occasion</h2>
        <div className="flex flex-wrap gap-2">
          {OCCASIONS.map((occ) => (
            <Link
              key={occ}
              href={occ === 'All' ? '/shop' : `/shop?occasion=${encodeURIComponent(occ)}`}
              className="rounded-full border border-[#E7E5E4] bg-white px-4 py-1.5 text-sm font-medium text-[#1C1917] transition hover:border-[#1E3A2F] hover:bg-[#F1F3EE]"
            >
              {occ}
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Bouquets */}
      <section className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURED_BOUQUETS.map((bouquet) => (
          <BouquetCard key={bouquet.id} bouquet={bouquet} />
        ))}
      </section>
    </main>
  );
}