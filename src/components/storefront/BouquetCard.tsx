import Link from 'next/link';
import Image from 'next/image';
import { formatMoney } from '@/lib/money';

export interface BouquetItem {
  id: string;
  slug: string;
  name: string;
  occasion: string;
  primaryFlowerType: string;
  imageUrl: string;
  isSameDayEligible: boolean;
  startingPriceCents: number;
  currency?: string;
}

interface BouquetCardProps {
  bouquet: BouquetItem;
}

export function BouquetCard({ bouquet }: BouquetCardProps) {
  return (
    <Link
      href={`/bouquets/${bouquet.slug}`}
      className="group block overflow-hidden rounded-xl border border-[#E7E5E4] bg-white transition hover:border-[#1E3A2F]/40"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F1F3EE]">
        <Image
          src={bouquet.imageUrl}
          alt={bouquet.name}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        {bouquet.isSameDayEligible && (
          <span className="absolute left-3 top-3 rounded-full bg-[#FAF8F5]/95 px-2.5 py-1 text-xs font-medium text-[#1E3A2F]">
            Same-Day Eligible
          </span>
        )}
      </div>

      <div className="p-4">
        <p className="text-xs font-medium uppercase tracking-wider text-[#57534E]">
          {bouquet.occasion} · {bouquet.primaryFlowerType}
        </p>
        <h3 className="mt-1 text-xl font-semibold text-[#1C1917] group-hover:text-[#1E3A2F]">
          {bouquet.name}
        </h3>
        <p className="mt-2 text-sm font-semibold tabular-nums text-[#1C1917]">
          From {formatMoney(bouquet.startingPriceCents, bouquet.currency ?? 'ETB')}
        </p>
      </div>
    </Link>
  );
}