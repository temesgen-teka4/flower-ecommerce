'use client';

import { formatMoney } from '@/lib/money';

export type FulfillmentOrderStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED';

export interface FulfillmentLineItem {
  id: string;
  bouquetName: string;
  tierName: string;
  stemCount: number;
  quantity: number;
  addOns: string[];
}

export interface FulfillmentOrderRecord {
  id: string;
  orderNumber: string;
  status: FulfillmentOrderStatus;
  deliveryDateLabel: string;
  windowLabel: string;
  zoneName: string;
  senderName: string;
  senderPhone?: string;
  isAnonymous: boolean;
  recipientName: string;
  recipientPhone: string;
  deliveryAddress: string;
  landmark?: string;
  handoffRule: 'HAND_TO_RECIPIENT' | 'LEAVE_AT_DOOR' | 'CALL_ON_ARRIVAL';
  giftMessage: string;
  substitutionConsent: boolean;
  totalCents: number;
  items: FulfillmentLineItem[];
}

const STATUS_META: Record<
  FulfillmentOrderStatus,
  {
    label: string;
    next?: FulfillmentOrderStatus;
    nextLabel?: string;
    badgeClass: string;
  }
> = {
  PENDING_PAYMENT: {
    label: 'Pending Payment',
    next: 'CONFIRMED',
    nextLabel: 'Mark Paid',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  CONFIRMED: {
    label: 'Confirmed',
    next: 'PREPARING',
    nextLabel: 'Start Bench Prep',
    badgeClass: 'bg-[#F1F3EE] text-[#1E3A2F] border-[#1E3A2F]/30',
  },
  PREPARING: {
    label: 'Preparing',
    next: 'OUT_FOR_DELIVERY',
    nextLabel: 'Dispatch Rider',
    badgeClass: 'bg-sky-50 text-sky-900 border-sky-200',
  },
  OUT_FOR_DELIVERY: {
    label: 'Out for Delivery',
    next: 'DELIVERED',
    nextLabel: 'Confirm Delivered',
    badgeClass: 'bg-orange-50 text-[#C85A32] border-[#C85A32]/30',
  },
  DELIVERED: {
    label: 'Delivered',
    badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  },
};

interface OrderFulfillmentCardProps {
  order: FulfillmentOrderRecord;
  onAdvanceStatus: (orderId: string, nextStatus: FulfillmentOrderStatus) => void;
  onPrintCard: (order: FulfillmentOrderRecord) => void;
}

export function OrderFulfillmentCard({
  order,
  onAdvanceStatus,
  onPrintCard,
}: OrderFulfillmentCardProps) {
  const meta = STATUS_META[order.status];

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-[#E7E5E4] bg-white p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-[#1C1917]">
                {order.orderNumber}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
              >
                {meta.label}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#57534E]">
              {order.zoneName} ·{' '}
              <span className="font-semibold tabular-nums text-[#1C1917]">
                {formatMoney(order.totalCents)}
              </span>
            </p>
          </div>

          {order.isAnonymous && (
            <span className="rounded border border-[#C85A32]/30 bg-[#FAF8F5] px-2 py-1 text-[11px] font-semibold text-[#C85A32]">
              Anonymous Sender
            </span>
          )}
        </div>

        {/* Bouquet & Add-Ons */}
        <div className="mt-4 rounded-xl bg-[#FAF8F5] p-3 text-xs">
          {order.items.map((item) => (
            <div key={item.id} className="space-y-0.5">
              <p className="font-semibold text-[#1C1917]">
                {item.quantity}× {item.bouquetName} — {item.tierName} (
                {item.stemCount} stems)
              </p>
              {item.addOns.length > 0 && (
                <p className="text-[#57534E]">
                  Extras: {item.addOns.join(', ')}
                </p>
              )}
            </div>
          ))}
        </div>

        {/* Recipient & Gift Note */}
        <div className="mt-4 space-y-1.5 text-xs text-[#57534E]">
          <p>
            <span className="font-semibold text-[#1C1917]">Recipient:</span>{' '}
            {order.recipientName} ({order.recipientPhone})
          </p>
          <p>
            <span className="font-semibold text-[#1C1917]">Address:</span>{' '}
            {order.deliveryAddress}
            {order.landmark ? ` (${order.landmark})` : ''}
          </p>
          <p className="italic text-[#1C1917]">“{order.giftMessage}”</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E7E5E4] pt-4">
        <button
          type="button"
          onClick={() => onPrintCard(order)}
          className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2 text-xs font-semibold text-[#1C1917] transition hover:bg-[#F1F3EE]"
        >
          Print Card &amp; Tag
        </button>

        {meta.next && meta.nextLabel && (
          <button
            type="button"
            onClick={() => onAdvanceStatus(order.id, meta.next!)}
            className="rounded-lg bg-[#1E3A2F] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#142820]"
          >
            {meta.nextLabel} →
          </button>
        )}
      </div>
    </article>
  );
}