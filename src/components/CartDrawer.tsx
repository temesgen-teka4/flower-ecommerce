'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { formatMoney } from '@/lib/money';
import { useCheckoutStore } from '@/store/checkoutStore';

export interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

type BagAddOn = {
  id: string;
  name: string;
  priceCents: number;
};

type BagItemShape = {
  id: string;
  name?: string;
  title?: string;
  bouquetName?: string;
  imageUrl?: string;
  tierName?: string;
  stemCount?: number;
  unitPriceCents: number;
  quantity: number;
  addOns?: BagAddOn[];
};

export function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  const router = useRouter();
  const items = useCheckoutStore((s) => s.items) as unknown as BagItemShape[];
  const updateQuantity = useCheckoutStore((s) => s.updateQuantity);
  const removeItem = useCheckoutStore((s) => s.removeItem);

  if (!isOpen) return null;

  const subtotalCents = items.reduce((sum, item) => {
    const addOnsList = Array.isArray(item.addOns) ? item.addOns : [];
    const addOnsCents = addOnsList.reduce(
      (aSum, addOn) => aSum + addOn.priceCents,
      0
    );
    return sum + (item.unitPriceCents + addOnsCents) * item.quantity;
  }, 0);

  function handleCheckout() {
    onClose();
    router.push('/checkout');
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1C1917]/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Gift Bag"
    >
      <div className="flex h-full w-full max-w-md flex-col justify-between border-l border-[#E7E5E4] bg-[#FAF8F5] text-[#1C1917] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E7E5E4] bg-white px-5 py-4">
          <div>
            <h2 className="font-serif-editorial text-xl font-semibold text-[#1C1917]">
              Gift Bag
            </h2>
            <p className="text-[11px] text-[#57534E]">
              Addis Ababa zone delivery &amp; time slot selected at checkout
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#1C1917] transition hover:bg-[#F1F3EE]"
          >
            Close
          </button>
        </div>

        {/* Line Items */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="rounded-2xl border border-[#E7E5E4] bg-white p-8 text-center">
              <p className="font-serif-editorial text-lg font-semibold text-[#1C1917]">
                Your gift bag is empty
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                Add a bouquet size tier from the catalog to hold fresh stems for
                your chosen delivery window.
              </p>
              <Link
                href="/shop"
                onClick={onClose}
                className="mt-4 inline-block rounded-lg bg-[#1E3A2F] px-4 py-2 text-xs font-semibold text-white"
              >
                Browse Bouquets
              </Link>
            </div>
          ) : (
            items.map((item) => {
              const displayName =
                item.bouquetName ?? item.name ?? item.title ?? 'Bouquet';
              const addOnsList = Array.isArray(item.addOns) ? item.addOns : [];
              const addOnsTotal = addOnsList.reduce(
                (sum, addOn) => sum + addOn.priceCents,
                0
              );
              const lineTotalCents =
                (item.unitPriceCents + addOnsTotal) * item.quantity;

              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[#E7E5E4] bg-white p-4"
                >
                  <div className="flex gap-3.5">
                    {item.imageUrl && (
                        <Image
                          src={item.imageUrl}
                          alt={displayName}
                          width={64}
                          height={64}
                          className="h-16 w-16 shrink-0 rounded-lg border border-[#E7E5E4] bg-[#F1F3EE] object-cover"
                        />
                        )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate font-serif-editorial text-base font-semibold text-[#1C1917]">
                          {displayName}
                        </h3>
                        <span className="shrink-0 text-xs font-bold tabular-nums text-[#1E3A2F]">
                          {formatMoney(lineTotalCents, 'ETB')}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-[#57534E]">
                        {item.tierName ? `${item.tierName} Tier` : 'Arrangement'}
                        {typeof item.stemCount === 'number'
                          ? ` · ${item.stemCount} stems`
                          : ''}
                      </p>

                      {addOnsList.length > 0 && (
                        <ul className="mt-1.5 space-y-0.5 text-[11px] text-[#57534E]">
                          {addOnsList.map((addOn) => (
                            <li key={addOn.id}>
                              + {addOn.name} (
                              {formatMoney(addOn.priceCents, 'ETB')})
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#E7E5E4] pt-2.5">
                    <div className="inline-flex items-center rounded-lg border border-[#E7E5E4] bg-[#FAF8F5]">
                      <button
                        type="button"
                        onClick={() =>
                          item.quantity <= 1
                            ? removeItem(item.id)
                            : updateQuantity(item.id, item.quantity - 1)
                        }
                        aria-label={`Decrease quantity for ${displayName}`}
                        className="px-2.5 py-1 text-xs font-bold text-[#1C1917] hover:bg-[#F1F3EE]"
                      >
                        −
                      </button>
                      <span className="px-2.5 text-xs font-semibold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.id, item.quantity + 1)
                        }
                        aria-label={`Increase quantity for ${displayName}`}
                        className="px-2.5 py-1 text-xs font-bold text-[#1C1917] hover:bg-[#F1F3EE]"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="text-[11px] font-semibold text-[#C85A32] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="space-y-3 border-t border-[#E7E5E4] bg-white px-5 py-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#57534E]">
                Bouquets &amp; Add-Ons Subtotal
              </span>
              <span className="text-sm font-bold tabular-nums text-[#1C1917]">
                {formatMoney(subtotalCents, 'ETB')}
              </span>
            </div>
            <p className="text-[11px] text-[#57534E]">
              Cooler stems are reserved for 15 minutes once an order reservation
              is created at checkout.
            </p>
            <button
              type="button"
              onClick={handleCheckout}
              className="w-full rounded-lg bg-[#1E3A2F] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#162C23]"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}