'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  calculateCartSubtotalCents,
  useCheckoutStore,
} from '@/store/checkoutStore';
import { useCheckoutSubmit } from '@/lib/hooks/useCheckoutSubmit';
import {
  validateCheckoutForm,
  type HandoffRule,
} from '@/lib/validation';
import { DeliverySlotPicker } from '@/components/storefront/DeliverySlotPicker';
import { formatMoney } from '@/lib/money';

export default function CheckoutPage() {
  const {
    items,
    zone,
    slot,
    senderName,
    senderEmail,
    senderPhone,
    isAnonymous,
    recipientName,
    recipientPhone,
    deliveryAddress,
    landmark,
    handoffRule,
    giftMessage,
    substitutionConsent,
    setZone,
    setSlot,
    updateGiftingDetails,
    updateItemQuantity,
  } = useCheckoutStore();

  const [errors, setErrors] = useState<Record<string, string>>({});
  const {
    submitting,
    formError,
    fieldErrors,
    handleCheckoutSubmit,
  } = useCheckoutSubmit();

  const subtotalCents = calculateCartSubtotalCents(items);
  const deliveryFeeCents = zone?.feeCents ?? 0;
  const totalCents = subtotalCents + deliveryFeeCents;
  const displayErrors = { ...errors, ...fieldErrors };

  function handleSubmit(e: React.FormEvent) {
    const check = validateCheckoutForm(
      {
        senderName,
        senderEmail,
        senderPhone,
        isAnonymous,
        recipientName,
        recipientPhone,
        deliveryAddress,
        landmark,
        handoffRule,
        giftMessage,
        substitutionConsent,
        zoneId: zone?.id,
        slotId: slot?.id,
      },
      items.length > 0
    );

    if (!check.valid) {
      e.preventDefault();
      setErrors(check.errors as Record<string, string>);
      return;
    }

    setErrors({});
    void handleCheckoutSubmit(e);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-[#1C1917] sm:text-4xl">
            Gifting &amp; Delivery Checkout
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Recipient details stay separate from sender info and print cleanly on the enclosure tag.
          </p>
        </div>
        <Link
          href="/shop"
          className="text-sm font-medium text-[#1E3A2F] hover:underline"
        >
          ← Add More Flowers
        </Link>
      </div>

      {displayErrors.cart && (
        <div className="mb-6 rounded-xl border border-[#C85A32]/40 bg-[#C85A32]/10 p-4 text-sm text-[#1C1917]">
          {displayErrors.cart}{' '}
          <Link href="/shop" className="font-semibold underline">
            Browse bouquets
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-12">
        {/* Left Column: Slot, Sender, Recipient, Gift Note */}
        <div className="space-y-8 lg:col-span-7">
          <section className="rounded-2xl border border-[#E7E5E4] bg-white p-6">
            <DeliverySlotPicker
              selectedZone={zone}
              selectedSlot={slot}
              onSelectZone={setZone}
              onSelectSlot={setSlot}
              zoneError={displayErrors.zoneId}
              slotError={displayErrors.slotId}
            />
          </section>

          <section className="rounded-2xl border border-[#E7E5E4] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1C1917]">
                Sender Details (For Receipt &amp; Updates)
              </h2>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#57534E]">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) =>
                    updateGiftingDetails({ isAnonymous: e.target.checked })
                  }
                  className="h-4 w-4 rounded accent-[#1E3A2F]"
                />
                Send anonymously to recipient
              </label>
            </div>

            {!isAnonymous && (
              <div>
                <label className="block text-xs font-medium text-[#57534E]">
                  Your Full Name *
                </label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) =>
                    updateGiftingDetails({ senderName: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2 text-sm"
                  placeholder="e.g., Selamawit Kebede"
                />
                {displayErrors.senderName && (
                  <p className="mt-1 text-xs text-[#C85A32]">
                    {displayErrors.senderName}
                  </p>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#57534E]">
                  Receipt Email (Optional)
                </label>
                <input
                  type="email"
                  value={senderEmail}
                  onChange={(e) =>
                    updateGiftingDetails({ senderEmail: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2 text-sm"
                  placeholder="you@example.com"
                />
                {displayErrors.senderEmail && (
                  <p className="mt-1 text-xs text-[#C85A32]">
                    {displayErrors.senderEmail}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E]">
                  Sender Phone (Optional)
                </label>
                <input
                  type="tel"
                  value={senderPhone}
                  onChange={(e) =>
                    updateGiftingDetails({ senderPhone: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2 text-sm"
                  placeholder="0911..."
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#E7E5E4] bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#1C1917]">
              Recipient &amp; Delivery Instructions
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#57534E]">
                  Recipient Name *
                </label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) =>
                    updateGiftingDetails({ recipientName: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2 text-sm"
                  placeholder="Recipient full name"
                />
                {displayErrors.recipientName && (
                  <p className="mt-1 text-xs text-[#C85A32]">
                    {displayErrors.recipientName}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E]">
                  Recipient Phone *
                </label>
                <input
                  type="tel"
                  value={recipientPhone}
                  onChange={(e) =>
                    updateGiftingDetails({ recipientPhone: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2 text-sm"
                  placeholder="0911223344"
                />
                {displayErrors.recipientPhone && (
                  <p className="mt-1 text-xs text-[#C85A32]">
                    {displayErrors.recipientPhone}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#57534E]">
                Delivery Address (Street, Building, Floor / Apartment) *
              </label>
              <input
                type="text"
                value={deliveryAddress}
                onChange={(e) =>
                  updateGiftingDetails({ deliveryAddress: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2 text-sm"
                placeholder="Bole Medhanialem, off Cameroon St..."
              />
              {displayErrors.deliveryAddress && (
                <p className="mt-1 text-xs text-[#C85A32]">
                  {displayErrors.deliveryAddress}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-[#57534E]">
                  Nearby Landmark (Helps Rider)
                </label>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) =>
                    updateGiftingDetails({ landmark: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2 text-sm"
                  placeholder="Near Edna Mall / Gate 2"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E]">
                  Rider Handoff Preference
                </label>
                <select
                  value={handoffRule}
                  onChange={(e) =>
                    updateGiftingDetails({
                      handoffRule: e.target.value as HandoffRule,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2 text-sm"
                >
                  <option value="HAND_TO_RECIPIENT">
                    Hand directly to recipient
                  </option>
                  <option value="CALL_ON_ARRIVAL">
                    Call recipient upon arrival
                  </option>
                  <option value="LEAVE_AT_DOOR">
                    Leave at reception / door if agreed
                  </option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-[#57534E]">
                  Gift Enclosure Card Note
                </label>
                <span className="text-xs tabular-nums text-[#57534E]">
                  {giftMessage.length}/200
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={200}
                value={giftMessage}
                onChange={(e) =>
                  updateGiftingDetails({ giftMessage: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2 text-sm"
                placeholder="Write a personal note for the card..."
              />
              {displayErrors.giftMessage && (
                <p className="mt-1 text-xs text-[#C85A32]">
                  {displayErrors.giftMessage}
                </p>
              )}
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs text-[#57534E]">
              <input
                type="checkbox"
                checked={substitutionConsent}
                onChange={(e) =>
                  updateGiftingDetails({
                    substitutionConsent: e.target.checked,
                  })
                }
                className="mt-0.5 h-4 w-4 rounded accent-[#1E3A2F]"
              />
              <span>
                I understand that seasonal blooms of equal or greater value may be
                substituted to preserve freshness and arrangement fullness.
              </span>
            </label>
            {displayErrors.substitutionConsent && (
              <p className="text-xs text-[#C85A32]">
                {displayErrors.substitutionConsent}
              </p>
            )}
          </section>
        </div>

        {/* Right Column: Order Summary & Gift Card Preview */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 space-y-6 rounded-2xl border border-[#E7E5E4] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#1C1917]">
              Order Summary
            </h2>

            {items.length === 0 ? (
              <p className="text-sm text-[#57534E]">
                No bouquets added yet. Pick an arrangement from the catalog to
                continue.
              </p>
            ) : (
              <div className="divide-y divide-[#E7E5E4]">
                {items.map((item) => {
                  const addOnsSum = item.addOns.reduce(
                    (s, a) => s + a.priceCents,
                    0
                  );
                  const lineTotal = (item.unitPriceCents + addOnsSum) * item.quantity;
                  return (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#1C1917]">
                          {item.name} ({item.tierName})
                        </p>
                        <p className="text-xs text-[#57534E]">
                          {item.stemCount} stems
                          {item.addOns.length > 0
                            ? ` · + ${item.addOns.map((a) => a.name).join(', ')}`
                            : ''}
                        </p>
                        <div className="mt-1.5 inline-flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() =>
                              updateItemQuantity(item.id, item.quantity - 1)
                            }
                            className="rounded border border-[#E7E5E4] px-2 py-0.5"
                          >
                            −
                          </button>
                          <span className="tabular-nums">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() =>
                              updateItemQuantity(item.id, item.quantity + 1)
                            }
                            className="rounded border border-[#E7E5E4] px-2 py-0.5"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <p className="text-sm font-semibold tabular-nums text-[#1C1917]">
                        {formatMoney(lineTotal)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-2 border-t border-[#E7E5E4] pt-4 text-sm">
              <div className="flex justify-between text-[#57534E]">
                <span>Bouquets &amp; Add-Ons</span>
                <span className="tabular-nums">{formatMoney(subtotalCents)}</span>
              </div>
              <div className="flex justify-between text-[#57534E]">
                <span>Delivery ({zone?.name ?? 'Select zone'})</span>
                <span className="tabular-nums">
                  {formatMoney(deliveryFeeCents)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E7E5E4] pt-2 text-base font-semibold text-[#1C1917]">
                <span>Total</span>
                <span className="tabular-nums">{formatMoney(totalCents)}</span>
              </div>
            </div>

            {/* Live Card Preview */}
            <div className="rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                Enclosure Card Preview
              </p>
              <p className="mt-2 font-serif-editorial text-lg italic text-[#1C1917]">
                {giftMessage.trim()
                  ? `“${giftMessage.trim()}”`
                  : '“Your personal gift note will appear here.”'}
              </p>
              <p className="mt-2 text-xs text-[#57534E]">
                From:{' '}
                <span className="font-medium text-[#1C1917]">
                  {isAnonymous
                    ? 'A Secret Admirer'
                    : senderName.trim() || 'Sender Name'}
                </span>
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#1E3A2F] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#142820] disabled:opacity-60"
            >
              {submitting
                ? 'Reserving Slot & Order…'
                : `Reserve & Pay — ${formatMoney(totalCents)}`}
            </button>

            {formError && (
              <p className="rounded-lg bg-[#F1F3EE] p-3 text-xs font-medium text-[#1E3A2F]">
                {formError}
              </p>
            )}
          </div>
        </div>
      </form>
    </main>
  );
}