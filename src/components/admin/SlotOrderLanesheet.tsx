'use client';

import { useState } from 'react';
import { formatMoney } from '@/lib/money';

export type FulfillmentStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'IN_PREP'
  | 'READY_FOR_DISPATCH'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface LaneOrderItemDTO {
  id: string;
  bouquetName: string;
  tierName: string;
  stemCount: number;
  quantity: number;
  addOnsSummary?: string[];
}

export interface LaneOrderDTO {
  id: string;
  orderNumber: string;
  deliveryDate: string;
  deliverySlotLabel: string;
  zoneName: string;
  recipientName: string;
  recipientPhone: string;
  landmarkNotes: string | null;
  handoffRule: string | null;
  senderName: string | null;
  isAnonymousGift: boolean;
  giftMessage: string | null;
  totalCents: number;
  status: FulfillmentStatus;
  items: LaneOrderItemDTO[];
}

interface SlotOrderLanesheetProps {
  slotLabel: string;
  deliveryDate: string;
  orders: LaneOrderDTO[];
  onSelectOrderForPrint: (order: LaneOrderDTO) => void;
  onStatusChange: (
    orderId: string,
    nextStatus: FulfillmentStatus
  ) => Promise<void> | void;
}

const NEXT_STATUS_MAP: Partial<
  Record<FulfillmentStatus, { status: FulfillmentStatus; label: string }>
> = {
  CONFIRMED: { status: 'IN_PREP', label: 'Start Prep' },
  IN_PREP: { status: 'READY_FOR_DISPATCH', label: 'Mark Ready' },
  READY_FOR_DISPATCH: {
    status: 'OUT_FOR_DELIVERY',
    label: 'Dispatch Rider',
  },
  OUT_FOR_DELIVERY: { status: 'DELIVERED', label: 'Mark Delivered' },
};

const STATUS_BADGE_STYLES: Record<FulfillmentStatus, string> = {
  PENDING_PAYMENT: 'border-amber-300 bg-amber-50 text-amber-900',
  CONFIRMED: 'border-sky-300 bg-sky-50 text-sky-900',
  IN_PREP: 'border-indigo-300 bg-indigo-50 text-indigo-900',
  READY_FOR_DISPATCH: 'border-[#1E3A2F]/30 bg-[#F1F3EE] text-[#1E3A2F]',
  OUT_FOR_DELIVERY: 'border-purple-300 bg-purple-50 text-purple-900',
  DELIVERED: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  CANCELLED: 'border-[#C85A32]/40 bg-orange-50 text-[#C85A32]',
};

export function SlotOrderLanesheet({
  slotLabel,
  deliveryDate,
  orders,
  onSelectOrderForPrint,
  onStatusChange,
}: SlotOrderLanesheetProps) {
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  async function handleAdvance(orderId: string, nextStatus: FulfillmentStatus) {
    setUpdatingOrderId(orderId);
    try {
      await onStatusChange(orderId, nextStatus);
    } finally {
      setUpdatingOrderId((current) => (current === orderId ? null : current));
    }
  }

  return (
    <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5E4] pb-3.5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#1E3A2F]">
            {deliveryDate}
          </p>
          <h2 className="font-serif-editorial text-xl font-semibold text-[#1C1917]">
            {slotLabel}
          </h2>
        </div>

        <span className="rounded-full border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-1 text-xs font-semibold text-[#1C1917]">
          {orders.length} {orders.length === 1 ? 'order' : 'orders'}
        </span>
      </div>

      {orders.length === 0 ? (
        <p className="py-8 text-center text-xs text-[#57534E]">
          No bouquets scheduled in this delivery window yet.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {orders.map((order) => {
            const nextAction = NEXT_STATUS_MAP[order.status];
            const isBusy = updatingOrderId === order.id;

            return (
              <article
                key={order.id}
                className="rounded-xl border border-[#E7E5E4] bg-[#FAF8F5] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#1C1917]">
                        #{order.orderNumber}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          STATUS_BADGE_STYLES[order.status]
                        }`}
                      >
                        {order.status.replaceAll('_', ' ')}
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#57534E] border border-[#E7E5E4]">
                        {order.zoneName}
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs font-semibold text-[#1C1917]">
                      Recipient: {order.recipientName} ·{' '}
                      <span className="font-mono text-[11px] font-normal text-[#57534E]">
                        {order.recipientPhone}
                      </span>
                    </p>

                    {order.landmarkNotes && (
                      <p className="mt-0.5 text-[11px] text-[#57534E]">
                        Landmark: {order.landmarkNotes}
                      </p>
                    )}

                    {order.handoffRule && (
                      <p className="mt-0.5 text-[11px] font-medium text-[#1E3A2F]">
                        Handoff: {order.handoffRule}
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    <p className="text-xs font-bold tabular-nums text-[#1C1917]">
                      {formatMoney(order.totalCents, 'ETB')}
                    </p>
                    <p className="text-[10px] text-[#57534E]">
                      {order.isAnonymousGift
                        ? 'Anonymous Gift'
                        : order.senderName
                          ? `From ${order.senderName}`
                          : 'Sender not listed'}
                    </p>
                  </div>
                </div>

                {/* Bouquet Line Items */}
                <ul className="mt-3 space-y-1 border-t border-[#E7E5E4] pt-2.5 text-xs text-[#1C1917]">
                  {order.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span>
                        <span className="font-semibold">{item.quantity}×</span>{' '}
                        {item.bouquetName}{' '}
                        <span className="text-[11px] text-[#57534E]">
                          ({item.tierName} · {item.stemCount} stems)
                        </span>
                      </span>
                      {item.addOnsSummary && item.addOnsSummary.length > 0 && (
                        <span className="text-[11px] text-[#57534E]">
                          {item.addOnsSummary.join(', ')}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>

                {/* Card Note Preview */}
                {order.giftMessage && (
                  <div className="mt-2.5 rounded-lg border border-[#E7E5E4] bg-white px-3 py-2 text-[11px] italic text-[#57534E]">
                    &ldquo;{order.giftMessage}&rdquo;
                  </div>
                )}

                {/* 1-Tap Actions */}
                <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-[#E7E5E4] pt-3">
                  <button
                    type="button"
                    onClick={() => onSelectOrderForPrint(order)}
                    className="rounded-lg border border-[#E7E5E4] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1917] transition hover:bg-[#F1F3EE]"
                  >
                    Print Card &amp; Tag
                  </button>

                  {nextAction && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAdvance(order.id, nextAction.status)}
                      className="rounded-lg bg-[#1E3A2F] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#162C23] disabled:opacity-50"
                    >
                      {isBusy ? 'Updating...' : nextAction.label}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}