import { Prisma, type HandoffRule, type PaymentProvider } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export interface CreateFlowerOrderItemInput {
  bouquetId: string;
  tierId: string;
  quantity: number;
  addOnIds: string[];
}

export interface CreateFlowerOrderInput {
  items: CreateFlowerOrderItemInput[];
  zoneId: string;
  slotId: string;
  sender: {
    name: string;
    email?: string;
    phone?: string;
    isAnonymous: boolean;
  };
  recipient: {
    name: string;
    phone: string;
    address: string;
    landmark?: string;
    handoffRule: HandoffRule;
  };
  giftMessage: string;
  substitutionConsent: boolean;
  paymentProvider?: PaymentProvider;
}

export class OrderDomainError extends Error {
  code:
    | 'SLOT_UNAVAILABLE'
    | 'CUTOFF_PASSED'
    | 'INSUFFICIENT_STEMS'
    | 'INVALID_CATALOG_ITEM';
  status: number;

  constructor(
    code: OrderDomainError['code'],
    message: string,
    status = 409
  ) {
    super(message);
    this.name = 'OrderDomainError';
    this.code = code;
    this.status = status;
  }
}

/**
 * Releases expired PENDING_PAYMENT holds so slot capacity and cooler stems
 * return to the pool before checking availability for a new order.
 */
async function releaseExpiredHoldsTx(tx: Prisma.TransactionClient, now: Date) {
  const expiredOrders = await tx.order.findMany({
    where: {
      status: 'PENDING_PAYMENT',
      holdExpiresAt: { lt: now },
    },
    select: {
      id: true,
      slotId: true,
      stemReservations: {
        where: { released: false },
        select: { id: true, stemBatchId: true, stemsHeld: true },
      },
    },
  });

  if (expiredOrders.length === 0) return;

  for (const expired of expiredOrders) {
    await tx.order.update({
      where: { id: expired.id },
      data: { status: 'EXPIRED' },
    });

    await tx.deliverySlot.update({
      where: { id: expired.slotId },
      data: { bookedCount: { decrement: 1 } },
    });

    for (const res of expired.stemReservations) {
      await tx.stemBatch.update({
        where: { id: res.stemBatchId },
        data: {
          availableStems: { increment: res.stemsHeld },
          reservedStems: { decrement: res.stemsHeld },
        },
      });

      await tx.orderStemReservation.update({
        where: { id: res.id },
        data: { released: true },
      });
    }
  }
}

export async function createFlowerOrder(input: CreateFlowerOrderInput) {
  const now = new Date();
  const holdExpiresAt = new Date(now.getTime() + 15 * 60 * 1000);
  const orderNumber = `PS-${Math.floor(100000 + Math.random() * 900000)}`;
  const txRef = `${orderNumber}-${Date.now()}`;

  return prisma.$transaction(
    async (tx) => {
      // 1. Reclaim expired 15-minute soft holds
      await releaseExpiredHoldsTx(tx, now);

      // 2. Row-lock the delivery slot to prevent concurrent overbooking
      const lockedSlots = await tx.$queryRaw<
        Array<{
          id: string;
          zoneId: string;
          cutoffAt: Date;
          maxCapacity: number;
          bookedCount: number;
          isPaused: boolean;
        }>
      >`
        SELECT "id", "zoneId", "cutoffAt", "maxCapacity", "bookedCount", "isPaused"
        FROM "DeliverySlot"
        WHERE "id" = ${input.slotId}
        FOR UPDATE
      `;

      const slot = lockedSlots[0];
      if (!slot || slot.zoneId !== input.zoneId) {
        throw new OrderDomainError(
          'SLOT_UNAVAILABLE',
          'Selected delivery window is invalid for this delivery zone.',
          400
        );
      }

      if (slot.isPaused || slot.bookedCount >= slot.maxCapacity) {
        throw new OrderDomainError(
          'SLOT_UNAVAILABLE',
          'This delivery window just filled up. Please choose another window.',
          409
        );
      }

      if (now >= new Date(slot.cutoffAt)) {
        throw new OrderDomainError(
          'CUTOFF_PASSED',
          'The cut-off time for this delivery window has passed.',
          409
        );
      }

      const zone = await tx.deliveryZone.findUnique({
        where: { id: input.zoneId },
      });

      if (!zone || !zone.isActive) {
        throw new OrderDomainError(
          'SLOT_UNAVAILABLE',
          'Selected delivery zone is currently unavailable.',
          400
        );
      }

      // 3. Load catalog tiers, stem recipes, and add-ons
      const tierIds = input.items.map((i) => i.tierId);
      const addOnIds = Array.from(
        new Set(input.items.flatMap((i) => i.addOnIds))
      );

      const [tiers, addOns] = await Promise.all([
        tx.bouquetTier.findMany({
          where: { id: { in: tierIds } },
          include: {
            bouquet: true,
            recipes: { include: { stemSku: true } },
          },
        }),
        addOnIds.length > 0
          ? tx.addOn.findMany({
              where: { id: { in: addOnIds }, isActive: true },
            })
          : Promise.resolve([]),
      ]);

      const tierById = new Map(tiers.map((t) => [t.id, t]));
      const addOnById = new Map(addOns.map((a) => [a.id, a]));

      // Aggregate required stems per StemSku across all line items
      const stemsNeededBySku = new Map<string, number>();
      let subtotalCents = 0;

      const preparedItems = input.items.map((rawItem) => {
        const tier = tierById.get(rawItem.tierId);
        if (!tier || !tier.bouquet.isActive || tier.bouquetId !== rawItem.bouquetId) {
          throw new OrderDomainError(
            'INVALID_CATALOG_ITEM',
            'One or more selected bouquets or size tiers are unavailable.',
            400
          );
        }

        const quantity = Math.min(25, Math.max(1, Math.floor(rawItem.quantity)));

        for (const recipe of tier.recipes) {
          const prev = stemsNeededBySku.get(recipe.stemSkuId) ?? 0;
          stemsNeededBySku.set(
            recipe.stemSkuId,
            prev + recipe.stemsRequired * quantity
          );
        }

        const resolvedAddOns = rawItem.addOnIds.map((id) => {
          const found = addOnById.get(id);
          if (!found) {
            throw new OrderDomainError(
              'INVALID_CATALOG_ITEM',
              'One or more selected add-ons are no longer available.',
              400
            );
          }
          return found;
        });

        const addOnsCents = resolvedAddOns.reduce(
          (sum, a) => sum + a.priceCents,
          0
        );
        subtotalCents += (tier.priceCents + addOnsCents) * quantity;

        return {
          bouquetId: tier.bouquetId,
          tierId: tier.id,
          bouquetName: tier.bouquet.name,
          tierName: tier.tierName,
          stemCount: tier.stemCount,
          unitPriceCents: tier.priceCents,
          quantity,
          addOns: resolvedAddOns,
        };
      });

      // 4. Lock cooler batches FIFO (earliest expiresAt first) and reserve stems
      const batchReservations: Array<{
        stemBatchId: string;
        stemsHeld: number;
      }> = [];

      const deliveryCutoff = new Date(slot.cutoffAt);

      for (const [stemSkuId, totalNeeded] of stemsNeededBySku.entries()) {
        const batches = await tx.$queryRaw<
          Array<{
            id: string;
            availableStems: number;
            expiresAt: Date;
          }>
        >`
          SELECT "id", "availableStems", "expiresAt"
          FROM "StemBatch"
          WHERE "stemSkuId" = ${stemSkuId}
            AND "availableStems" > 0
            AND "expiresAt" >= ${deliveryCutoff}
          ORDER BY "expiresAt" ASC
          FOR UPDATE
        `;

        let remaining = totalNeeded;

        for (const batch of batches) {
          if (remaining <= 0) break;
          const take = Math.min(batch.availableStems, remaining);

          await tx.stemBatch.update({
            where: { id: batch.id },
            data: {
              availableStems: { decrement: take },
              reservedStems: { increment: take },
            },
          });

          batchReservations.push({
            stemBatchId: batch.id,
            stemsHeld: take,
          });

          remaining -= take;
        }

        if (remaining > 0) {
          throw new OrderDomainError(
            'INSUFFICIENT_STEMS',
            'Fresh cooler stem stock is insufficient for the requested quantity.',
            409
          );
        }
      }

      // 5. Increment slot booking & persist the Order + snapshots + stem ledger
      await tx.deliverySlot.update({
        where: { id: slot.id },
        data: { bookedCount: { increment: 1 } },
      });

      const deliveryFeeCents = zone.feeCents;
      const totalCents = subtotalCents + deliveryFeeCents;

      const order = await tx.order.create({
        data: {
          orderNumber,
          txRef,
          status: 'PENDING_PAYMENT',
          paymentProvider: input.paymentProvider ?? 'CHAPA',
          currency: 'ETB',
          subtotalCents,
          deliveryFeeCents,
          totalCents,
          holdExpiresAt,
          zoneId: zone.id,
          slotId: slot.id,
          senderName: input.sender.name,
          senderEmail: input.sender.email || null,
          senderPhone: input.sender.phone || null,
          isAnonymous: input.sender.isAnonymous,
          recipientName: input.recipient.name,
          recipientPhone: input.recipient.phone,
          deliveryAddress: input.recipient.address,
          landmark: input.recipient.landmark || null,
          handoffRule: input.recipient.handoffRule,
          giftMessage: input.giftMessage,
          substitutionConsent: input.substitutionConsent,
          items: {
            create: preparedItems.map((item) => ({
              bouquetId: item.bouquetId,
              tierId: item.tierId,
              bouquetName: item.bouquetName,
              tierName: item.tierName,
              stemCount: item.stemCount,
              unitPriceCents: item.unitPriceCents,
              quantity: item.quantity,
              addOns: {
                create: item.addOns.map((a) => ({
                  addOnId: a.id,
                  name: a.name,
                  priceCents: a.priceCents,
                })),
              },
            })),
          },
          stemReservations: {
            create: batchReservations.map((r) => ({
              stemBatchId: r.stemBatchId,
              stemsHeld: r.stemsHeld,
            })),
          },
        },
        include: {
          items: { include: { addOns: true } },
          zone: true,
          slot: true,
        },
      });

      return order;
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      maxWait: 5000,
      timeout: 10000,
    }
  );
}