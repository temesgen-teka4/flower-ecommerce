'use client';

import Link from 'next/link';
import { formatMoney } from '@/lib/money';
import {
  calculateCartSubtotalCents,
  useCheckoutStore,
} from '@/store/checkoutStore';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function CartDrawer({ open, onClose }: CartDrawerProps) {
  const items = useCheckoutStore((s) => s.items);
  const updateQuantity = useCheckoutStore((s) => s.updateQuantity);
  const removeItem = useCheckoutStore((s) => s.removeItem);

  if (!open) return null;

  const subtotalCents = calculateCartSubtotalCents(items);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      {/* Backdrop click closes drawer */}
      <button
        type="button"
        aria-label="Close order bag"
        onClick={onClose}
        className="flex-1 cursor-default"
      />

      <aside className="relative flex h-full w-full max-w-md flex-col justify-between border-l border-[#E7E5E4] bg-[#FAF8F5] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E7E5E4] pb-4">
          <div>
            <h2 className="font-serif-editorial text-2xl font-semibold text-[#1C1917]">
              Your Flower Bag
            </h2>
            <p className="text-xs text-[#57534E]">
              {items.length === 0
                ? 'No bouquets selected yet'
                : `${items.reduce((s, i) => s + i.quantity, 0)} arrangement(s) ready`}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E7E5E4] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-[#F1F3EE]"
          >
            Close
          </button>
        </div>

        {/* Cart Items */}
        <div className="my-4 flex-1 space-y-3 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <div className="rounded-2xl border border-[#E7E5E4] bg-white p-8 text-center">
              <p className="text-sm font-medium text-[#1C1917]">
                Your flower bag is empty.
              </p>
              <p className="mt-1 text-xs text-[#57534E]">
                Choose a hand-tied bouquet and size tier to schedule delivery.
              </p>
              <Link
                href="/shop"
                onClick={onClose}
                className="mt-4 inline-block rounded-lg bg-[#1E3A2F] px-4 py-2.5 text-xs font-semibold text-white"
              >
                Browse Bouquets
              </Link>
            </div>
          ) : (
            items.map((item) => {
              const addOnsCents = item.addOns.reduce(
                (sum, a) => sum + a.priceCents,
                0
              );
              const lineTotalCents =
                (item.unitPriceCents + addOnsCents) * item.quantity;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#E7E5E4] bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#1C1917]">
                        {item.name}
                      </p>
                      <p className="text-xs text-[#57534E]">
                        {item.tierName} · {item.stemCount} stems each
                      </p>
                      {item.addOns.length > 0 && (
                        <p className="mt-1 text-[11px] text-[#1E3A2F]">
                          + {item.addOns.map((a) => a.name).join(', ')}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="text-xs font-medium text-[#57534E] hover:text-[#C85A32]"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-[#E7E5E4] pt-3">
                    <div className="inline-flex items-center rounded-lg border border-[#E7E5E4] bg-[#FAF8F5]">
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.id, item.quantity - 1)
                        }
                        className="px-2.5 py-1 text-xs font-semibold text-[#1C1917]"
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
                        className="px-2.5 py-1 text-xs font-semibold text-[#1C1917]"
                      >
                        +
                      </button>
                    </div>

                    <span className="text-sm font-semibold tabular-nums text-[#1C1917]">
                      {formatMoney(lineTotalCents)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer & Checkout Action */}
        <div className="border-t border-[#E7E5E4] pt-4 space-y-3">
          <p className="text-[11px] leading-relaxed text-[#57534E]">
            Freshness guarantee: if a bloom variety is unavailable, our florist
            substitutes an equal or higher-value seasonal stem. Delivery zone
            fees are calculated at checkout.
          </p>

          <div className="flex items-center justify-between text-sm font-semibold text-[#1C1917]">
            <span>Bouquets Subtotal</span>
            <span className="tabular-nums">{formatMoney(subtotalCents)}</span>
          </div>

          <Link
            href="/checkout"
            onClick={onClose}
            className={`block w-full rounded-lg px-5 py-3.5 text-center text-sm font-semibold text-white transition ${
              items.length === 0
                ? 'pointer-events-none bg-[#A8A29E]'
                : 'bg-[#1E3A2F] hover:bg-[#142820]'
            }`}
          >
            Continue to Checkout →
          </Link>
        </div>
      </aside>
    </div>
  );
}