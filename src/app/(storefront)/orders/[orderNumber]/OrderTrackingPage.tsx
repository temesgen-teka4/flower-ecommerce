'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { formatMoney } from '@/lib/money';
import { fetchOrderStatus, ApiError } from '@/lib/api';

interface TimelineStep {
  key: 'CONFIRMED' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'DELIVERED';
  label: string;
  description: string;
  completed: boolean;
  active: boolean;
  timestamp: string | null;
}

interface TrackedOrderItem {
  id: string;
  bouquetId: string;
  bouquetName: string;
  tierName: string;
  stemCount: number;
  unitPriceCents: number;
  quantity: number;
  addOns: Array<{ id: string; name: string; priceCents: number }>;
}

interface TrackedOrderResponse {
  orderNumber: string;
  status:
    | 'PENDING_PAYMENT'
    | 'CONFIRMED'
    | 'PREPARING'
    | 'OUT_FOR_DELIVERY'
    | 'DELIVERED'
    | 'CANCELLED'
    | 'EXPIRED';
  currency: string;
  subtotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
  holdExpiresAt: string;
  paidAt: string | null;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
  sender: {
    isAnonymous: boolean;
    displayName: string;
  };
  delivery: {
    zoneCode: string;
    zoneName: string;
    deliveryDate: string;
    windowLabel: string;
    recipientName: string;
    recipientPhone: string;
    deliveryAddress: string;
    landmark: string | null;
    handoffRule: 'HAND_TO_RECIPIENT' | 'LEAVE_AT_DOOR' | 'CALL_ON_ARRIVAL';
    giftMessage: string;
    substitutionConsent: boolean;
    riderName: string | null;
    riderPhone: string | null;
    proofPhotoUrl: string | null;
    recipientReceived: boolean | null;
    deliveryNotes: string | null;
  };
  items: TrackedOrderItem[];
  timeline: TimelineStep[];
}

const HANDOFF_LABELS: Record<
  TrackedOrderResponse['delivery']['handoffRule'],
  string
> = {
  HAND_TO_RECIPIENT: 'Hand directly to recipient',
  CALL_ON_ARRIVAL: 'Call recipient on arrival',
  LEAVE_AT_DOOR: 'Leave at reception / door if agreed',
};

const STATUS_BANNER: Record<
  TrackedOrderResponse['status'],
  { title: string; subtitle: string; badgeClass: string }
> = {
  PENDING_PAYMENT: {
    title: 'Awaiting Payment Confirmation',
    subtitle:
      'Your delivery window and cooler stems are held for 15 minutes while Chapa verifies payment.',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-900',
  },
  CONFIRMED: {
    title: 'Order Confirmed',
    subtitle:
      'Payment received. Our florists have scheduled your stems for bench prep.',
    badgeClass: 'border-[#1E3A2F]/30 bg-[#F1F3EE] text-[#1E3A2F]',
  },
  PREPARING: {
    title: 'Hand-Tying on the Florist Bench',
    subtitle:
      'Fresh stems are being conditioned, arranged, and paired with your enclosure card.',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-900',
  },
  OUT_FOR_DELIVERY: {
    title: 'Courier En Route',
    subtitle:
      'Your arrangement has left the studio and is on the way to the recipient.',
    badgeClass: 'border-[#C85A32]/30 bg-orange-50 text-[#C85A32]',
  },
  DELIVERED: {
    title: 'Delivered with Care',
    subtitle:
      'Your flowers have arrived and drop-off confirmation has been recorded.',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  },
  CANCELLED: {
    title: 'Order Cancelled',
    subtitle: 'This order was cancelled and reserved stems were released.',
    badgeClass: 'border-stone-300 bg-stone-100 text-stone-700',
  },
  EXPIRED: {
    title: 'Payment Hold Expired',
    subtitle:
      'The 15-minute checkout reservation elapsed before payment cleared.',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-900',
  },
};

function formatEatTime(iso: string | null): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleTimeString('en-US', {
      timeZone: 'Africa/Addis_Ababa',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return null;
  }
}

export default function OrderTrackingPage({
  orderNumber,
}: {
  orderNumber: string;
}) {
  const cleanOrderNumber = decodeURIComponent(orderNumber ?? '').trim();

  const [order, setOrder] = useState<TrackedOrderResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadOrder = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const data = await fetchOrderStatus(cleanOrderNumber, signal);
        if (!data) {
          setNotFound(true);
          setOrder(null);
          return;
        }
        setNotFound(false);
        setErrorMsg(null);
        setOrder(data as unknown as TrackedOrderResponse);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : 'Unable to load order tracking details.'
        );
      } finally {
        setLoading(false);
      }
    },
    [cleanOrderNumber]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadOrder(controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadOrder]);

  // Poll every 12 seconds while order is active / awaiting payment
  useEffect(() => {
    if (!order) return;
    const isTerminal =
      order.status === 'DELIVERED' ||
      order.status === 'CANCELLED' ||
      order.status === 'EXPIRED';

    if (isTerminal) return;

    const interval = window.setInterval(() => {
      loadOrder();
    }, 12000);

    return () => window.clearInterval(interval);
  }, [order, loadOrder]);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      {/* Storefront Top Bar */}
      <header className="border-b border-[#E7E5E4] bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="font-serif-editorial text-2xl font-semibold tracking-tight text-[#1E3A2F]"
          >
            Petals &amp; Stem
          </Link>

          <Link
            href="/shop"
            className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition hover:bg-[#F1F3EE]"
          >
            Send Another Bouquet
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {loading ? (
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-10 text-center">
            <p className="text-sm font-medium text-[#57534E]">
              Loading live status for {cleanOrderNumber}...
            </p>
          </div>
        ) : notFound ? (
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-10 text-center space-y-3">
            <h1 className="font-serif-editorial text-2xl font-semibold text-[#1C1917]">
              Order Not Found
            </h1>
            <p className="mx-auto max-w-md text-xs leading-relaxed text-[#57534E]">
              We could not locate order{' '}
              <span className="font-mono font-semibold text-[#1C1917]">
                {cleanOrderNumber}
              </span>
              . Double-check your confirmation link or contact our florist desk.
            </p>
            <Link
              href="/shop"
              className="mt-2 inline-block rounded-lg bg-[#1E3A2F] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Browse Fresh Bouquets
            </Link>
          </div>
        ) : errorMsg || !order ? (
          <div className="rounded-2xl border border-[#C85A32]/30 bg-white p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-[#C85A32]">
              {errorMsg ?? 'Something went wrong loading your order.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                loadOrder();
              }}
              className="rounded-lg bg-[#1E3A2F] px-4 py-2 text-xs font-semibold text-white"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Status Header Card */}
            <section className="rounded-2xl border border-[#E7E5E4] bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#57534E]">
                    Order Reference
                  </p>
                  <h1 className="mt-0.5 font-serif-editorial text-3xl font-semibold text-[#1C1917]">
                    {order.orderNumber}
                  </h1>
                  <p className="mt-1 text-xs text-[#57534E]">
                    Scheduled for{' '}
                    <span className="font-semibold text-[#1C1917]">
                      {order.delivery.deliveryDate}
                    </span>{' '}
                    ·{' '}
                    <span className="font-semibold text-[#1E3A2F]">
                      {order.delivery.windowLabel}
                    </span>
                  </p>
                </div>

                <span
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${STATUS_BANNER[order.status].badgeClass}`}
                >
                  {STATUS_BANNER[order.status].title}
                </span>
              </div>

              <p className="mt-4 rounded-xl bg-[#FAF8F5] px-4 py-3 text-xs leading-relaxed text-[#57534E]">
                {STATUS_BANNER[order.status].subtitle}
              </p>

              {/* 4-Step Live Fulfillment Timeline */}
              <div className="mt-6 grid gap-3 sm:grid-cols-4">
                {order.timeline.map((step, index) => {
                  const formattedTime = formatEatTime(step.timestamp);
                  return (
                    <div
                      key={step.key}
                      className={`rounded-xl border p-3.5 transition ${
                        step.active
                          ? 'border-[#1E3A2F] bg-[#F1F3EE]'
                          : step.completed
                            ? 'border-emerald-200 bg-emerald-50/50'
                            : 'border-[#E7E5E4] bg-[#FAF8F5]/70 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-semibold">
                        <span
                          className={
                            step.completed ? 'text-[#1E3A2F]' : 'text-[#57534E]'
                          }
                        >
                          0{index + 1} ·{' '}
                          {step.completed ? 'Done' : 'Upcoming'}
                        </span>
                        {formattedTime && (
                          <span className="font-mono text-[10px] text-[#57534E]">
                            {formattedTime} EAT
                          </span>
                        )}
                      </div>

                      <p className="mt-1.5 text-xs font-bold text-[#1C1917]">
                        {step.label}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#57534E]">
                        {step.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Drop-Off Photo Proof Banner (Shown once delivered) */}
            {order.status === 'DELIVERED' && (
              <section className="rounded-2xl border border-emerald-200 bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5E4] pb-3">
                  <div>
                    <h2 className="text-sm font-bold text-emerald-950">
                      Courier Drop-Off Confirmation
                    </h2>
                    <p className="text-xs text-[#57534E]">
                      {order.deliveredAt
                        ? `Delivered at ${formatEatTime(order.deliveredAt)} EAT`
                        : 'Delivery completed'}
                      {order.delivery.riderName
                        ? ` by ${order.delivery.riderName}`
                        : ''}
                    </p>
                  </div>

                  {order.delivery.recipientReceived !== null && (
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
                      {order.delivery.recipientReceived
                        ? 'Received in fresh condition'
                        : 'Left per handoff instructions'}
                    </span>
                  )}
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2 sm:items-center">
                  {order.delivery.proofPhotoUrl ? (
                    <div className="overflow-hidden rounded-xl border border-[#E7E5E4] bg-[#FAF8F5]">
                      <Image
                        src={order.delivery.proofPhotoUrl}
                        alt={`Drop-off proof for ${order.orderNumber}`}
                        width={900}
                        height={600}
                        unoptimized
                        className="max-h-72 w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] p-6 text-xs text-[#57534E]">
                      Courier confirmed handoff at the delivery address.
                    </div>
                  )}

                  <div className="space-y-2 text-xs text-[#57534E]">
                    <p className="font-semibold text-[#1C1917]">
                      Delivery Summary
                    </p>
                    <p>
                      <span className="font-medium text-[#1C1917]">
                        Recipient:
                      </span>{' '}
                      {order.delivery.recipientName}
                    </p>
                    <p>
                      <span className="font-medium text-[#1C1917]">Zone:</span>{' '}
                      {order.delivery.zoneName}
                    </p>
                    {order.delivery.deliveryNotes && (
                      <p className="rounded-lg bg-[#FAF8F5] p-3 text-[#1C1917]">
                        <span className="font-semibold">Courier Note:</span>{' '}
                        {order.delivery.deliveryNotes}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Recipient & Enclosure Card + Arrangement Breakdown */}
            <div className="grid gap-6 md:grid-cols-2">
              {/* Recipient & Gift Card */}
              <section className="rounded-2xl border border-[#E7E5E4] bg-white p-6 space-y-4">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#1C1917]">
                  Recipient &amp; Enclosure Card
                </h2>

                <div className="space-y-1.5 text-xs text-[#57534E]">
                  <p>
                    <span className="font-semibold text-[#1C1917]">
                      Recipient:
                    </span>{' '}
                    {order.delivery.recipientName} (
                    {order.delivery.recipientPhone})
                  </p>
                  <p>
                    <span className="font-semibold text-[#1C1917]">Zone:</span>{' '}
                    {order.delivery.zoneName}
                  </p>
                  <p>
                    <span className="font-semibold text-[#1C1917]">
                      Address:
                    </span>{' '}
                    {order.delivery.deliveryAddress}
                  </p>
                  {order.delivery.landmark && (
                    <p>
                      <span className="font-semibold text-[#1C1917]">
                        Landmark:
                      </span>{' '}
                      {order.delivery.landmark}
                    </p>
                  )}
                  <p>
                    <span className="font-semibold text-[#1C1917]">
                      Handoff:
                    </span>{' '}
                    {HANDOFF_LABELS[order.delivery.handoffRule]}
                  </p>
                </div>

                {/* Enclosure Card Preview */}
                <div className="rounded-xl border border-[#1E3A2F]/20 bg-[#FAF8F5] p-4 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-[#1E3A2F]">
                    Gift Note
                  </p>
                  <blockquote className="my-2 font-serif-editorial text-lg italic text-[#1C1917]">
                    {order.delivery.giftMessage
                      ? `“${order.delivery.giftMessage}”`
                      : '“Fresh blooms sent with warm wishes.”'}
                  </blockquote>
                  <p className="text-[11px] font-medium text-[#57534E]">
                    From: {order.sender.displayName}
                  </p>
                </div>
              </section>

              {/* Arrangement & Receipt Summary */}
              <section className="flex flex-col justify-between rounded-2xl border border-[#E7E5E4] bg-white p-6">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#1C1917]">
                    Bouquets &amp; Receipt
                  </h2>

                  <div className="mt-4 divide-y divide-[#E7E5E4]">
                    {order.items.map((item) => {
                      const addOnsTotal = item.addOns.reduce(
                        (s, a) => s + a.priceCents,
                        0
                      );
                      const lineTotal =
                        (item.unitPriceCents + addOnsTotal) * item.quantity;

                      return (
                        <div key={item.id} className="py-3 first:pt-0">
                          <div className="flex items-start justify-between gap-2 text-xs">
                            <div>
                              <p className="font-semibold text-[#1C1917]">
                                {item.quantity}× {item.bouquetName}
                              </p>
                              <p className="text-[#57534E]">
                                {item.tierName} · {item.stemCount} stems each
                              </p>
                              {item.addOns.length > 0 && (
                                <p className="mt-0.5 text-[11px] text-[#1E3A2F]">
                                  + {item.addOns.map((a) => a.name).join(', ')}
                                </p>
                              )}
                            </div>
                            <span className="font-semibold tabular-nums text-[#1C1917]">
                              {formatMoney(lineTotal, order.currency)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 border-t border-[#E7E5E4] pt-4 text-xs">
                  <div className="flex justify-between text-[#57534E]">
                    <span>Subtotal</span>
                    <span className="tabular-nums">
                      {formatMoney(order.subtotalCents, order.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#57534E]">
                    <span>Delivery ({order.delivery.zoneName})</span>
                    <span className="tabular-nums">
                      {formatMoney(order.deliveryFeeCents, order.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 text-sm font-bold text-[#1C1917]">
                    <span>Total Paid</span>
                    <span className="tabular-nums">
                      {formatMoney(order.totalCents, order.currency)}
                    </span>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}