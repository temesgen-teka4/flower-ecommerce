import { PrismaClient, AddOnCategory } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Builds a UTC Date representing a wall-clock hour/minute in East Africa Time (UTC+3).
 */
function eatDateTime(
  year: number,
  month: number,
  day: number,
  hour24: number,
  minute = 0
): Date {
  // EAT is UTC+3, so UTC = wallClock - 3 hours
  return new Date(Date.UTC(year, month - 1, day, hour24 - 3, minute, 0, 0));
}

function dateOnlyUtc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

async function main() {
  // 1. Ethiopian Delivery Zones (Addis Ababa)
  const zonesData = [
    {
      code: 'zone-bole',
      name: 'Bole & Airport Area',
      feeCents: 25000, // 250.00 ETB
      isActive: true,
    },
    {
      code: 'zone-cmc',
      name: 'CMC & Megenagna',
      feeCents: 30000, // 300.00 ETB
      isActive: true,
    },
    {
      code: 'zone-piassa-kazanchis',
      name: 'Kazanchis, Bole Medhanialem & Piassa',
      feeCents: 35000, // 350.00 ETB
      isActive: true,
    },
  ];

  const zones = new Map<string, { id: string; code: string }>();
  for (const z of zonesData) {
    const record = await prisma.deliveryZone.upsert({
      where: { code: z.code },
      update: { name: z.name, feeCents: z.feeCents, isActive: z.isActive },
      create: z,
    });
    zones.set(record.code, { id: record.id, code: record.code });
  }

  // 2. Delivery Slots (today and tomorrow in East Africa Time)
  const eatNow = new Date(Date.now() + 3 * 60 * 60 * 1000);
  const today = eatNow.toISOString().slice(0, 10);
  const tomorrow = new Date(eatNow.getTime() + 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const scheduleDays = [today, tomorrow].map((iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return { y, m, d };
  });

  const windows = [
    {
      windowLabel: '10:30 AM – 1:30 PM EAT',
      cutoffHour: 14,
      maxCapacity: 12,
      bookedCount: 4,
    },
    {
      windowLabel: '2:30 PM – 5:30 PM EAT',
      cutoffHour: 14,
      maxCapacity: 15,
      bookedCount: 6,
    },
  ];

  for (const zone of zones.values()) {
    for (const day of scheduleDays) {
      const deliveryDate = dateOnlyUtc(day.y, day.m, day.d);
      const cutoffAt = eatDateTime(day.y, day.m, day.d, 14, 0); // 2:00 PM EAT

      for (const win of windows) {
        await prisma.deliverySlot.upsert({
          where: {
            zoneId_deliveryDate_windowLabel: {
              zoneId: zone.id,
              deliveryDate,
              windowLabel: win.windowLabel,
            },
          },
          update: {
            cutoffAt,
            maxCapacity: win.maxCapacity,
            isPaused: false,
          },
          create: {
            zoneId: zone.id,
            deliveryDate,
            windowLabel: win.windowLabel,
            cutoffAt,
            maxCapacity: win.maxCapacity,
            bookedCount: win.bookedCount,
            isPaused: false,
          },
        });
      }
    }
  }

  // 3. Stem SKUs & Perishable Cooler Batches
  const stemSkusData = [
    {
      skuCode: 'ROSE-RED-60CM',
      name: 'Highland Red Rose (60cm)',
      color: 'Crimson Red',
      unitCostCents: 6500,
    },
    {
      skuCode: 'ROSE-BLUSH-50CM',
      name: 'Soft Blush Rose (50cm)',
      color: 'Blush Pink',
      unitCostCents: 5500,
    },
    {
      skuCode: 'LILY-WHITE-ORI',
      name: 'Oriental White Lily',
      color: 'Ivory White',
      unitCostCents: 11000,
    },
    {
      skuCode: 'EUC-SILVER-SPRIG',
      name: 'Silver Dollar Eucalyptus',
      color: 'Sage Green',
      unitCostCents: 3500,
    },
  ];

  const skuByCode = new Map<string, string>();
  for (const sku of stemSkusData) {
    const record = await prisma.stemSku.upsert({
      where: { skuCode: sku.skuCode },
      update: {
        name: sku.name,
        color: sku.color,
        unitCostCents: sku.unitCostCents,
      },
      create: sku,
    });
    skuByCode.set(record.skuCode, record.id);
  }

  const batchesData = [
    {
      batchCode: 'BATCH-ROSE-RED-01',
      skuCode: 'ROSE-RED-60CM',
      expiresAt: eatDateTime(
        eatNow.getUTCFullYear(),
        eatNow.getUTCMonth() + 1,
        eatNow.getUTCDate() + 5,
        18,
        0
      ),
      availableStems: 250,
      reservedStems: 0,
    },
    {
      batchCode: 'BATCH-ROSE-RED-02',
      skuCode: 'ROSE-RED-60CM',
      expiresAt: eatDateTime(
        eatNow.getUTCFullYear(),
        eatNow.getUTCMonth() + 1,
        eatNow.getUTCDate() + 9,
        18,
        0
      ),
      availableStems: 350,
      reservedStems: 0,
    },
    {
      batchCode: 'BATCH-ROSE-BLUSH-01',
      skuCode: 'ROSE-BLUSH-50CM',
      expiresAt: eatDateTime(
        eatNow.getUTCFullYear(),
        eatNow.getUTCMonth() + 1,
        eatNow.getUTCDate() + 6,
        18,
        0
      ),
      availableStems: 320,
      reservedStems: 0,
    },
    {
      batchCode: 'BATCH-LILY-WHITE-01',
      skuCode: 'LILY-WHITE-ORI',
      expiresAt: eatDateTime(
        eatNow.getUTCFullYear(),
        eatNow.getUTCMonth() + 1,
        eatNow.getUTCDate() + 7,
        18,
        0
      ),
      availableStems: 260,
      reservedStems: 0,
    },
    {
      batchCode: 'BATCH-EUC-SILVER-01',
      skuCode: 'EUC-SILVER-SPRIG',
      expiresAt: eatDateTime(
        eatNow.getUTCFullYear(),
        eatNow.getUTCMonth() + 1,
        eatNow.getUTCDate() + 8,
        18,
        0
      ),
      availableStems: 450,
      reservedStems: 0,
    },
  ];

  for (const b of batchesData) {
    const stemSkuId = skuByCode.get(b.skuCode);
    if (!stemSkuId) continue;

    await prisma.stemBatch.upsert({
      where: { batchCode: b.batchCode },
      update: {
        expiresAt: b.expiresAt,
        availableStems: b.availableStems,
        reservedStems: b.reservedStems,
      },
      create: {
        batchCode: b.batchCode,
        stemSkuId,
        expiresAt: b.expiresAt,
        availableStems: b.availableStems,
        reservedStems: b.reservedStems,
      },
    });
  }

  // 4. Add-Ons (Glass Vase, Artisanal Chocolates, Keepsake Card)
  const addOnsData = [
    {
      code: 'addon-vase',
      name: 'Cylinder Glass Vase',
      category: AddOnCategory.VASE,
      priceCents: 65000, // 650.00 ETB
      isActive: true,
    },
    {
      code: 'addon-choco',
      name: 'Artisanal Dark Truffles (12pc)',
      category: AddOnCategory.GIFT,
      priceCents: 85000, // 850.00 ETB
      isActive: true,
    },
    {
      code: 'addon-card',
      name: 'Cotton Keepsake Card & Wax Seal',
      category: AddOnCategory.CARD,
      priceCents: 15000, // 150.00 ETB
      isActive: true,
    },
  ];

  for (const addOn of addOnsData) {
    await prisma.addOn.upsert({
      where: { code: addOn.code },
      update: {
        name: addOn.name,
        category: addOn.category,
        priceCents: addOn.priceCents,
        isActive: addOn.isActive,
      },
      create: addOn,
    });
  }

  // 5. Bouquets, Tiers & Stem Recipes Across Romantic, Sympathy, Congratulations, Birthday & Everyday
  const bouquetsData = [
    // ======================== ROMANTIC ========================
    {
      slug: 'velvet-crimson-roses',
      name: 'Velvet Crimson Roses',
      description:
        'Long-stemmed Ethiopian highland red roses hand-tied with silver eucalyptus and wrapped in botanical linen.',
      occasion: 'Romantic',
      flowerType: 'Roses',
      imageUrl: '/images/bouquets/velvet-crimson-roses.jpg',
      tiers: [
        {
          tierName: 'Standard',
          stemCount: 12,
          priceCents: 240000, // 2,400.00 ETB
          description: '10 red roses + 2 silver eucalyptus stems.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 10 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 2 },
          ],
        },
        {
          tierName: 'Deluxe',
          stemCount: 18,
          priceCents: 340000, // 3,400.00 ETB
          description: '15 red roses + 3 silver eucalyptus stems.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 15 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 3 },
          ],
        },
        {
          tierName: 'Premium',
          stemCount: 28,
          priceCents: 485000, // 4,850.00 ETB
          description: '24 red roses + 4 silver eucalyptus stems.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 24 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 4 },
          ],
        },
      ],
    },
    {
      slug: 'blush-velvet-romance',
      name: 'Blush & Velvet Romance',
      description:
        'A passionate pairing of deep crimson and soft blush roses nestled in fragrant eucalyptus for anniversaries and date nights.',
      occasion: 'Romantic',
      flowerType: 'Roses',
      imageUrl: '/images/bouquets/blush-velvet-romance.jpg',
      tiers: [
        {
          tierName: 'Standard',
          stemCount: 14,
          priceCents: 255000, // 2,550.00 ETB
          description: '6 red roses + 6 blush roses + 2 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 6 },
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 6 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 2 },
          ],
        },
        {
          tierName: 'Deluxe',
          stemCount: 22,
          priceCents: 375000, // 3,750.00 ETB
          description: '10 red roses + 8 blush roses + 4 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 10 },
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 8 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 4 },
          ],
        },
        {
          tierName: 'Premium',
          stemCount: 32,
          priceCents: 520000, // 5,200.00 ETB
          description: '15 red roses + 12 blush roses + 5 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 15 },
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 12 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 5 },
          ],
        },
      ],
    },
    {
      slug: 'midnight-devotion-lily-rose',
      name: 'Midnight Devotion Lily & Rose',
      description:
        'Statement highland red roses accented with perfumed white oriental lilies for unforgettable proposals and milestones.',
      occasion: 'Romantic',
      flowerType: 'Mixed Seasonal',
      imageUrl: '/images/bouquets/midnight-devotion.jpg',
      tiers: [
        {
          tierName: 'Standard',
          stemCount: 13,
          priceCents: 280000, // 2,800.00 ETB
          description: '8 red roses + 3 white lilies + 2 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 8 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 3 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 2 },
          ],
        },
        {
          tierName: 'Deluxe',
          stemCount: 20,
          priceCents: 410000, // 4,100.00 ETB
          description: '12 red roses + 5 white lilies + 3 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 12 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 5 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 3 },
          ],
        },
        {
          tierName: 'Premium',
          stemCount: 30,
          priceCents: 575000, // 5,750.00 ETB
          description: '18 red roses + 8 white lilies + 4 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 18 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 8 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 4 },
          ],
        },
      ],
    },

    // ======================== SYMPATHY ========================
    {
      slug: 'peaceful-ivory-tribute',
      name: 'Peaceful Ivory Tribute',
      description:
        'Calm oriental white lilies and soft blush stems arranged with fragrant eucalyptus for respectful sympathy and remembrance.',
      occasion: 'Sympathy',
      flowerType: 'Lilies',
      imageUrl: '/images/bouquets/peaceful-ivory-tribute.jpg',
      tiers: [
        {
          tierName: 'Standard',
          stemCount: 10,
          priceCents: 255000, // 2,550.00 ETB
          description: '5 white lilies + 2 blush roses + 3 eucalyptus.',
          recipes: [
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 5 },
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 2 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 3 },
          ],
        },
        {
          tierName: 'Deluxe',
          stemCount: 16,
          priceCents: 365000, // 3,650.00 ETB
          description: '8 white lilies + 4 blush roses + 4 eucalyptus.',
          recipes: [
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 8 },
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 4 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 4 },
          ],
        },
        {
          tierName: 'Premium',
          stemCount: 24,
          priceCents: 510000, // 5,100.00 ETB
          description: '12 white lilies + 6 blush roses + 6 eucalyptus.',
          recipes: [
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 12 },
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 6 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 6 },
          ],
        },
      ],
    },
    {
      slug: 'serene-white-lily-sanctuary',
      name: 'Serene White Lily Sanctuary',
      description:
        'Pure ivory oriental lilies framed by lush silver dollar eucalyptus to convey enduring peace and quiet comfort.',
      occasion: 'Sympathy',
      flowerType: 'Lilies',
      imageUrl: '/images/bouquets/serene-lily-sanctuary.jpg',
      tiers: [
        {
          tierName: 'Standard',
          stemCount: 9,
          priceCents: 245000, // 2,450.00 ETB
          description: '6 white lilies + 3 silver eucalyptus stems.',
          recipes: [
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 6 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 3 },
          ],
        },
        {
          tierName: 'Deluxe',
          stemCount: 14,
          priceCents: 355000, // 3,550.00 ETB
          description: '10 white lilies + 4 silver eucalyptus stems.',
          recipes: [
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 10 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 4 },
          ],
        },
        {
          tierName: 'Premium',
          stemCount: 21,
          priceCents: 495000, // 4,950.00 ETB
          description: '15 white lilies + 6 silver eucalyptus stems.',
          recipes: [
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 15 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 6 },
          ],
        },
      ],
    },
    {
      slug: 'graceful-remembrance-blush',
      name: 'Graceful Remembrance Arrangement',
      description:
        'Gentle blush roses paired with white lilies and soft sage foliage, suited for family homes and memorial gatherings.',
      occasion: 'Sympathy',
      flowerType: 'Mixed Seasonal',
      imageUrl: '/images/bouquets/graceful-remembrance.jpg',
      tiers: [
        {
          tierName: 'Standard',
          stemCount: 12,
          priceCents: 230000, // 2,300.00 ETB
          description: '6 blush roses + 3 white lilies + 3 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 6 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 3 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 3 },
          ],
        },
        {
          tierName: 'Deluxe',
          stemCount: 18,
          priceCents: 330000, // 3,300.00 ETB
          description: '9 blush roses + 5 white lilies + 4 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 9 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 5 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 4 },
          ],
        },
        {
          tierName: 'Premium',
          stemCount: 26,
          priceCents: 455000, // 4,550.00 ETB
          description: '13 blush roses + 7 white lilies + 6 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 13 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 7 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 6 },
          ],
        },
      ],
    },

    // ======================== CONGRATULATIONS ========================
    {
      slug: 'grand-triumph-blossom',
      name: 'Grand Triumph Blossom',
      description:
        'Luminous white lilies and bold crimson roses balanced with silver eucalyptus to mark graduations, promotions, and new milestones.',
      occasion: 'Congratulations',
      flowerType: 'Mixed Seasonal',
      imageUrl: '/images/bouquets/grand-triumph-blossom.jpg',
      tiers: [
        {
          tierName: 'Standard',
          stemCount: 13,
          priceCents: 270000, // 2,700.00 ETB
          description: '6 red roses + 4 white lilies + 3 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 6 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 4 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 3 },
          ],
        },
        {
          tierName: 'Deluxe',
          stemCount: 20,
          priceCents: 385000, // 3,850.00 ETB
          description: '10 red roses + 6 white lilies + 4 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 10 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 6 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 4 },
          ],
        },
        {
          tierName: 'Premium',
          stemCount: 28,
          priceCents: 525000, // 5,250.00 ETB
          description: '14 red roses + 9 white lilies + 5 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 14 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 9 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 5 },
          ],
        },
      ],
    },
    {
      slug: 'celebration-tricolor-bouquet',
      name: 'Celebration Trio Bouquet',
      description:
        'A vibrant blend of crimson roses, blush roses, and ivory lilies designed for business launches, engagements, and big achievements.',
      occasion: 'Congratulations',
      flowerType: 'Mixed Seasonal',
      imageUrl: '/images/bouquets/celebration-trio.jpg',
      tiers: [
        {
          tierName: 'Standard',
          stemCount: 14,
          priceCents: 260000, // 2,600.00 ETB
          description: '5 red roses + 4 blush roses + 3 lilies + 2 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 5 },
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 4 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 3 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 2 },
          ],
        },
        {
          tierName: 'Deluxe',
          stemCount: 22,
          priceCents: 390000, // 3,900.00 ETB
          description: '8 red roses + 6 blush roses + 5 lilies + 3 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 8 },
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 6 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 5 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 3 },
          ],
        },
        {
          tierName: 'Premium',
          stemCount: 31,
          priceCents: 535000, // 5,350.00 ETB
          description: '12 red roses + 8 blush roses + 7 lilies + 4 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-RED-60CM', stemsRequired: 12 },
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 8 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 7 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 4 },
          ],
        },
      ],
    },
    {
      slug: 'new-beginnings-white-blush',
      name: 'New Beginnings White & Blush',
      description:
        'Crisp white lilies and cheerful blush roses celebrating new homes, graduations, and new family arrivals.',
      occasion: 'Congratulations',
      flowerType: 'Lilies',
      imageUrl: '/images/bouquets/new-beginnings.jpg',
      tiers: [
        {
          tierName: 'Standard',
          stemCount: 12,
          priceCents: 235000, // 2,350.00 ETB
          description: '5 blush roses + 4 white lilies + 3 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 5 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 4 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 3 },
          ],
        },
        {
          tierName: 'Deluxe',
          stemCount: 19,
          priceCents: 345000, // 3,450.00 ETB
          description: '8 blush roses + 7 white lilies + 4 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 8 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 7 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 4 },
          ],
        },
        {
          tierName: 'Premium',
          stemCount: 27,
          priceCents: 475000, // 4,750.00 ETB
          description: '12 blush roses + 10 white lilies + 5 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 12 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 10 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 5 },
          ],
        },
      ],
    },

    // ======================== BIRTHDAY ========================
    {
      slug: 'sunlit-meadow-mix',
      name: 'Sunlit Meadow Mix',
      description:
        'Fragrant white lilies paired with soft blush roses and airy greenery for birthdays, celebrations, and warm thank-yous.',
      occasion: 'Birthday',
      flowerType: 'Mixed Seasonal',
      imageUrl: '/images/bouquets/sunlit-meadow-mix.jpg',
      tiers: [
        {
          tierName: 'Standard',
          stemCount: 12,
          priceCents: 195000, // 1,950.00 ETB
          description: '6 blush roses + 3 white lilies + 3 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 6 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 3 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 3 },
          ],
        },
        {
          tierName: 'Deluxe',
          stemCount: 18,
          priceCents: 285000, // 2,850.00 ETB
          description: '9 blush roses + 5 white lilies + 4 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 9 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 5 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 4 },
          ],
        },
        {
          tierName: 'Premium',
          stemCount: 25,
          priceCents: 395000, // 3,950.00 ETB
          description: '12 blush roses + 7 white lilies + 6 eucalyptus.',
          recipes: [
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 12 },
            { skuCode: 'LILY-WHITE-ORI', stemsRequired: 7 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 6 },
          ],
        },
      ],
    },

    // ======================== EVERYDAY ========================
    {
      slug: 'blush-linen-everyday',
      name: 'Blush Linen Everyday',
      description:
        'Delicate blush roses and fresh silver eucalyptus tied for everyday warmth, housewarmings, or a thoughtful just-because gesture.',
      occasion: 'Everyday',
      flowerType: 'Roses',
      imageUrl: '/images/bouquets/blush-linen-everyday.jpg',
      tiers: [
        {
          tierName: 'Standard',
          stemCount: 11,
          priceCents: 180000, // 1,800.00 ETB
          description: '8 blush roses + 3 silver eucalyptus stems.',
          recipes: [
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 8 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 3 },
          ],
        },
        {
          tierName: 'Deluxe',
          stemCount: 17,
          priceCents: 265000, // 2,650.00 ETB
          description: '13 blush roses + 4 silver eucalyptus stems.',
          recipes: [
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 13 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 4 },
          ],
        },
        {
          tierName: 'Premium',
          stemCount: 24,
          priceCents: 360000, // 3,600.00 ETB
          description: '19 blush roses + 5 silver eucalyptus stems.',
          recipes: [
            { skuCode: 'ROSE-BLUSH-50CM', stemsRequired: 19 },
            { skuCode: 'EUC-SILVER-SPRIG', stemsRequired: 5 },
          ],
        },
      ],
    },
  ];

  for (const b of bouquetsData) {
    const bouquet = await prisma.bouquet.upsert({
      where: { slug: b.slug },
      update: {
        name: b.name,
        description: b.description,
        occasion: b.occasion,
        flowerType: b.flowerType,
        imageUrl: b.imageUrl,
        isActive: true,
      },
      create: {
        slug: b.slug,
        name: b.name,
        description: b.description,
        occasion: b.occasion,
        flowerType: b.flowerType,
        imageUrl: b.imageUrl,
        isActive: true,
      },
    });

    for (const t of b.tiers) {
      const tier = await prisma.bouquetTier.upsert({
        where: {
          bouquetId_tierName: {
            bouquetId: bouquet.id,
            tierName: t.tierName,
          },
        },
        update: {
          stemCount: t.stemCount,
          priceCents: t.priceCents,
          description: t.description,
        },
        create: {
          bouquetId: bouquet.id,
          tierName: t.tierName,
          stemCount: t.stemCount,
          priceCents: t.priceCents,
          description: t.description,
        },
      });

      for (const r of t.recipes) {
        const stemSkuId = skuByCode.get(r.skuCode);
        if (!stemSkuId) continue;

        await prisma.tierStemRecipe.upsert({
          where: {
            bouquetTierId_stemSkuId: {
              bouquetTierId: tier.id,
              stemSkuId,
            },
          },
          update: {
            stemsRequired: r.stemsRequired,
          },
          create: {
            bouquetTierId: tier.id,
            stemSkuId,
            stemsRequired: r.stemsRequired,
          },
        });
      }
    }
  }

  console.log(
    'Seed completed: 11 bouquets across Romantic (3), Sympathy (3), Congratulations (3), Birthday (1), and Everyday (1).'
  );
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });