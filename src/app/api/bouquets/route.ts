import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

const SUPPORTED_OCCASIONS = new Set([
  'romantic',
  'sympathy',
  'birthday',
  'congratulations',
  'everyday',
]);

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const occasionParam = searchParams.get('occasion')?.trim();
    const flowerTypeParam = searchParams.get('flowerType')?.trim();
    const maxPriceParam = searchParams.get('maxPriceCents')?.trim();

    if (
      occasionParam &&
      occasionParam.toLowerCase() !== 'all' &&
      !SUPPORTED_OCCASIONS.has(occasionParam.toLowerCase())
    ) {
      return NextResponse.json(
        {
          message:
            'Unsupported occasion filter. Expected Romantic, Sympathy, Birthday, Congratulations, Everyday, or all.',
        },
        { status: 400 }
      );
    }

    let maxPriceCents: number | undefined;
    if (maxPriceParam) {
      const parsed = Number(maxPriceParam);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        return NextResponse.json(
          { message: 'maxPriceCents must be a positive number.' },
          { status: 400 }
        );
      }
      maxPriceCents = Math.floor(parsed);
    }

    const where: Prisma.BouquetWhereInput = {
      isActive: true,
    };

    if (occasionParam && occasionParam.toLowerCase() !== 'all') {
      where.occasion = {
        equals: occasionParam,
        mode: 'insensitive',
      };
    }

    if (flowerTypeParam && flowerTypeParam.toLowerCase() !== 'all') {
      where.flowerType = {
        equals: flowerTypeParam,
        mode: 'insensitive',
      };
    }

    if (maxPriceCents !== undefined) {
      where.tiers = {
        some: {
          priceCents: { lte: maxPriceCents },
        },
      };
    }

    const [bouquets, addOns] = await Promise.all([
      prisma.bouquet.findMany({
        where,
        include: {
          tiers: {
            orderBy: { priceCents: 'asc' },
            include: {
              recipes: {
                include: {
                  stemSku: {
                    select: {
                      id: true,
                      skuCode: true,
                      name: true,
                      color: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: [{ occasion: 'asc' }, { name: 'asc' }],
      }),
      prisma.addOn.findMany({
        where: { isActive: true },
        orderBy: { priceCents: 'asc' },
      }),
    ]);

    const formattedBouquets = bouquets.map((b) => {
      const filteredTiers =
        maxPriceCents !== undefined
          ? b.tiers.filter((t) => t.priceCents <= maxPriceCents)
          : b.tiers;

      const startingPriceCents =
        filteredTiers.length > 0
          ? Math.min(...filteredTiers.map((t) => t.priceCents))
          : 0;

      return {
        id: b.id,
        slug: b.slug,
        name: b.name,
        description: b.description,
        occasion: b.occasion,
        flowerType: b.flowerType,
        imageUrl: b.imageUrl,
        startingPriceCents,
        tiers: filteredTiers.map((t) => ({
          id: t.id,
          tierName: t.tierName,
          stemCount: t.stemCount,
          priceCents: t.priceCents,
          description: t.description,
          recipes: t.recipes.map((r) => ({
            stemSkuId: r.stemSkuId,
            skuCode: r.stemSku.skuCode,
            stemName: r.stemSku.name,
            color: r.stemSku.color,
            stemsRequired: r.stemsRequired,
          })),
        })),
      };
    });

    return NextResponse.json(
      {
        count: formattedBouquets.length,
        filters: {
          occasion: occasionParam ?? null,
          flowerType: flowerTypeParam ?? null,
          maxPriceCents: maxPriceCents ?? null,
        },
        bouquets: formattedBouquets,
        addOns,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : 'Unable to fetch flower catalog.',
      },
      { status: 500 }
    );
  }
}