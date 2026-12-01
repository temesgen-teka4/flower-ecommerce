import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface RouteContext {
  params: Promise<{ slug: string }> | { slug: string };
}

interface RawRecipeRow {
  stemSkuId?: string;
  stemsRequired?: number;
  quantity?: number;
  stemSku?: {
    id?: string;
    skuCode?: string;
    code?: string;
    name?: string;
    color?: string;
  } | null;
}

interface RawTierRow {
  id: string;
  tierName?: string;
  name?: string;
  stemCount?: number;
  priceCents: number;
  description?: string | null;
  recipes?: RawRecipeRow[];
  bouquetRecipes?: RawRecipeRow[];
}

interface RawAddOnRow {
  id: string;
  code?: string;
  name: string;
  description?: string | null;
  priceCents: number;
  active?: boolean;
}

const FALLBACK_ADDONS = [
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

function normalizeRecipes(tier: RawTierRow) {
  const source = Array.isArray(tier.recipes)
    ? tier.recipes
    : Array.isArray(tier.bouquetRecipes)
      ? tier.bouquetRecipes
      : [];

  return source.map((recipe, idx) => ({
    stemSkuId: recipe.stemSku?.id ?? recipe.stemSkuId ?? `sku-${idx}`,
    skuCode:
      recipe.stemSku?.skuCode ?? recipe.stemSku?.code ?? `STEM-${idx + 1}`,
    stemName: recipe.stemSku?.name ?? 'Seasonal Stem',
    color: recipe.stemSku?.color ?? 'Seasonal',
    stemsRequired: recipe.stemsRequired ?? recipe.quantity ?? 1,
  }));
}

export async function GET(
  _req: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  try {
    const resolvedParams = await Promise.resolve(context.params);
    const rawSlug = resolvedParams?.slug;

    if (!rawSlug || typeof rawSlug !== 'string' || rawSlug.trim() === '') {
      return NextResponse.json(
        { message: 'Bouquet slug is required.' },
        { status: 400 }
      );
    }

    const slug = decodeURIComponent(rawSlug).trim();

    const bouquetClient = prisma as unknown as {
      bouquet: {
        findUnique: (args: Record<string, unknown>) => Promise<{
          id: string;
          slug: string;
          name: string;
          description: string;
          occasion: string;
          flowerType: string;
          imageUrl: string;
          careInstructions?: string | null;
          tiers?: RawTierRow[];
          addOns?: RawAddOnRow[];
        } | null>;
      };
      addOn?: {
        findMany?: (args?: Record<string, unknown>) => Promise<RawAddOnRow[]>;
      };
      bouquetAddOn?: {
        findMany?: (args?: Record<string, unknown>) => Promise<RawAddOnRow[]>;
      };
    };

    const bouquetRecord = await bouquetClient.bouquet.findUnique({
      where: { slug },
      include: {
        tiers: {
          orderBy: { priceCents: 'asc' },
          include: {
            recipes: {
              include: {
                stemSku: true,
              },
            },
          },
        },
      },
    });

    if (!bouquetRecord) {
      return NextResponse.json(
        { message: `No bouquet found for "${slug}".` },
        { status: 404 }
      );
    }

    let addOns = Array.isArray(bouquetRecord.addOns)
      ? bouquetRecord.addOns
      : [];

    if (addOns.length === 0) {
      if (typeof bouquetClient.addOn?.findMany === 'function') {
        addOns = await bouquetClient.addOn.findMany({
          orderBy: { priceCents: 'asc' },
        });
      } else if (typeof bouquetClient.bouquetAddOn?.findMany === 'function') {
        addOns = await bouquetClient.bouquetAddOn.findMany({
          orderBy: { priceCents: 'asc' },
        });
      }
    }

    const normalizedAddOns =
      addOns.length > 0
        ? addOns
            .filter((a) => a.active !== false)
            .map((a, idx) => ({
              id: a.id,
              code: a.code ?? `ADDON_${idx + 1}`,
              name: a.name,
              description: a.description ?? null,
              priceCents: a.priceCents,
            }))
        : FALLBACK_ADDONS;

    const tiers = Array.isArray(bouquetRecord.tiers)
      ? bouquetRecord.tiers.map((tier, idx) => ({
          id: tier.id,
          tierName: tier.tierName ?? tier.name ?? `Tier ${idx + 1}`,
          stemCount: tier.stemCount ?? 0,
          priceCents: tier.priceCents,
          description: tier.description ?? null,
          recipes: normalizeRecipes(tier),
        }))
      : [];

    const startingPriceCents =
      tiers.length > 0 ? Math.min(...tiers.map((t) => t.priceCents)) : 0;

    return NextResponse.json({
      bouquet: {
        id: bouquetRecord.id,
        slug: bouquetRecord.slug,
        name: bouquetRecord.name,
        description: bouquetRecord.description,
        occasion: bouquetRecord.occasion,
        flowerType: bouquetRecord.flowerType,
        imageUrl: bouquetRecord.imageUrl,
        careInstructions: bouquetRecord.careInstructions ?? null,
        startingPriceCents,
        tiers,
        addOns: normalizedAddOns,
      },
    });
  } catch (err) {
    console.error('[GET /api/bouquets/[slug]] Error:', err);
    return NextResponse.json(
      { message: 'Failed to load bouquet details from database.' },
      { status: 500 }
    );
  }
}