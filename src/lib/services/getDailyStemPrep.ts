import { prisma } from '@/lib/prisma';

export interface StemPrepRequirement {
  stemSkuId: string;
  skuCode: string;
  name: string;
  color: string;
  requiredStems: number;
  coolerAvailableStems: number;
  coolerReservedStems: number;
  shortageStems: number;
  orderCount: number;
}

export interface DailyStemPrepSummary {
  dateISO: string;
  totalOrders: number;
  totalStemsRequired: number;
  hasShortage: boolean;
  stems: StemPrepRequirement[];
}

function parseTargetDateUtc(dateISO?: string): {
  dateISO: string;
  dateUtc: Date;
} {
  const clean = dateISO?.trim();
  const normalized =
    clean && /^\d{4}-\d{2}-\d{2}$/.test(clean)
      ? clean
      : new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

  return {
    dateISO: normalized,
    dateUtc: new Date(`${normalized}T00:00:00.000Z`),
  };
}

/**
 * Sums required cooler stems across CONFIRMED and PREPARING orders for a target
 * delivery date (YYYY-MM-DD) and compares them against current cooler batch stock.
 */
export async function getDailyStemPrep(
  rawDateISO?: string
): Promise<DailyStemPrepSummary> {
  const { dateISO, dateUtc } = parseTargetDateUtc(rawDateISO);

  const [orders, stemSkus] = await Promise.all([
    prisma.order.findMany({
      where: {
        status: { in: ['CONFIRMED', 'PREPARING'] },
        slot: {
          deliveryDate: dateUtc,
        },
      },
      select: {
        id: true,
        items: {
          select: {
            quantity: true,
            tier: {
              select: {
                recipes: {
                  select: {
                    stemSkuId: true,
                    stemsRequired: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.stemSku.findMany({
      include: {
        batches: {
          where: {
            expiresAt: { gte: new Date() },
          },
          select: {
            availableStems: true,
            reservedStems: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    }),
  ]);

  const requiredBySku = new Map<string, number>();
  const orderIdsBySku = new Map<string, Set<string>>();

  for (const order of orders) {
    for (const item of order.items) {
      const qty = Math.max(1, item.quantity);
      for (const recipe of item.tier.recipes) {
        const needed = recipe.stemsRequired * qty;
        requiredBySku.set(
          recipe.stemSkuId,
          (requiredBySku.get(recipe.stemSkuId) ?? 0) + needed
        );

        let seenOrders = orderIdsBySku.get(recipe.stemSkuId);
        if (!seenOrders) {
          seenOrders = new Set<string>();
          orderIdsBySku.set(recipe.stemSkuId, seenOrders);
        }
        seenOrders.add(order.id);
      }
    }
  }

  let totalStemsRequired = 0;
  let hasShortage = false;

  const stems: StemPrepRequirement[] = stemSkus
    .map((sku) => {
      const requiredStems = requiredBySku.get(sku.id) ?? 0;
      const coolerAvailableStems = sku.batches.reduce(
        (sum, b) => sum + b.availableStems,
        0
      );
      const coolerReservedStems = sku.batches.reduce(
        (sum, b) => sum + b.reservedStems,
        0
      );

      // Total stems on hand in valid batches for this SKU
      const totalOnHand = coolerAvailableStems + coolerReservedStems;
      const shortageStems = Math.max(0, requiredStems - totalOnHand);

      totalStemsRequired += requiredStems;
      if (shortageStems > 0) {
        hasShortage = true;
      }

      return {
        stemSkuId: sku.id,
        skuCode: sku.skuCode,
        name: sku.name,
        color: sku.color,
        requiredStems,
        coolerAvailableStems,
        coolerReservedStems,
        shortageStems,
        orderCount: orderIdsBySku.get(sku.id)?.size ?? 0,
      };
    })
    .sort((a, b) => b.requiredStems - a.requiredStems || a.name.localeCompare(b.name));

  return {
    dateISO,
    totalOrders: orders.length,
    totalStemsRequired,
    hasShortage,
    stems,
  };
}