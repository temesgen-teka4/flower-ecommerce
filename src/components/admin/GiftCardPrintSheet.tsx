'use client';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED';

export interface FulfillmentOrderItem {
  id: string;
  bouquetName: string;
  tierName: string;
  stemCount: number;
  quantity: number;
  addOns: string[];
}

export interface FulfillmentOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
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
  items: FulfillmentOrderItem[];
}

interface GiftCardPrintSheetProps {
  order: FulfillmentOrder | null;
  onClose: () => void;
}

const HANDOFF_LABELS: Record<FulfillmentOrder['handoffRule'], string> = {
  HAND_TO_RECIPIENT: 'Hand directly to recipient',
  CALL_ON_ARRIVAL: 'Call recipient on arrival',
  LEAVE_AT_DOOR: 'Leave at reception / door if agreed',
};

export function GiftCardPrintSheet({ order, onClose }: GiftCardPrintSheetProps) {
  if (!order) return null;

  function handlePrint() {
    window.print();
  }

  return (
    <>
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #florist-print-sheet,
          #florist-print-sheet * {
            visibility: visible;
          }
          #florist-print-sheet {
            position: fixed;
            inset: 0;
            width: 100%;
            background: #ffffff;
            padding: 16mm;
            box-shadow: none;
            border: none;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
        <div
          id="florist-print-sheet"
          className="w-full max-w-2xl rounded-2xl border border-[#E7E5E4] bg-white p-6 shadow-xl sm:p-8"
        >
          {/* Screen-only Action Bar */}
          <div className="no-print mb-6 flex items-center justify-between border-b border-[#E7E5E4] pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1E3A2F]">
                Print Preview · Enclosure Card &amp; Rider Tag
              </p>
              <p className="text-xs text-[#57534E]">
                {order.isAnonymous
                  ? 'Anonymous order: sender identity is hidden on the recipient card.'
                  : 'Sender name will appear at the bottom of the enclosure card.'}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handlePrint}
                className="rounded-lg bg-[#1E3A2F] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#142820]"
              >
                Print Tag &amp; Card
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3.5 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#F1F3EE]"
              >
                Close
              </button>
            </div>
          </div>

          {/* Printable Section 1: Recipient Enclosure Card */}
          <div className="rounded-xl border-2 border-[#1E3A2F]/30 bg-[#FAF8F5] p-6 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#1E3A2F]">
              Petals &amp; Stem · Enclosure Card
            </p>
            <p className="mt-2 text-xs text-[#57534E]">
              For <span className="font-semibold text-[#1C1917]">{order.recipientName}</span>
            </p>

            <blockquote className="mx-auto my-6 max-w-md font-serif-editorial text-2xl italic leading-relaxed text-[#1C1917]">
              {order.giftMessage.trim()
                ? `“${order.giftMessage.trim()}”`
                : '“Wishing you a bright and memorable day.”'}
            </blockquote>

            <p className="text-sm font-medium text-[#1C1917]">
              {order.isAnonymous
                ? 'With warm wishes'
                : `With love, ${order.senderName}`}
            </p>
          </div>

          {/* Cut / Fold Divider */}
          <div className="my-5 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-widest text-[#57534E]">
            <div className="h-px flex-1 border-t border-dashed border-[#A8A29E]" />
            <span>Fold or Detach — Rider &amp; Bench Tag</span>
            <div className="h-px flex-1 border-t border-dashed border-[#A8A29E]" />
          </div>

          {/* Printable Section 2: Florist Bench & Rider Dispatch Tag */}
          <div className="rounded-xl border border-[#E7E5E4] bg-white p-5 text-xs text-[#1C1917]">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E7E5E4] pb-3">
              <div>
                <p className="text-base font-bold">{order.orderNumber}</p>
                <p className="text-[#57534E]">
                  {order.deliveryDateLabel} · <span className="font-semibold text-[#1C1917]">{order.windowLabel}</span>
                </p>
              </div>
              <span className="rounded-md bg-[#F1F3EE] px-2.5 py-1 font-semibold text-[#1E3A2F]">
                {order.zoneName}
              </span>
            </div>

            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
                  Deliver To
                </p>
                <p className="mt-1 font-semibold">{order.recipientName}</p>
                <p className="font-mono text-xs">{order.recipientPhone}</p>
                <p className="mt-1 text-[#57534E]">{order.deliveryAddress}</p>
                {order.landmark && (
                  <p className="mt-0.5 text-[#57534E]">
                    <span className="font-medium text-[#1C1917]">Landmark:</span> {order.landmark}
                  </p>
                )}
                <p className="mt-1 font-medium text-[#1E3A2F]">
                  Handoff: {HANDOFF_LABELS[order.handoffRule]}
                </p>
              </div>

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
                  Arrangement Specs
                </p>
                <ul className="mt-1 space-y-1">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      <span className="font-semibold">
                        {item.quantity}× {item.bouquetName}
                      </span>{' '}
                      ({item.tierName}, {item.stemCount} stems)
                      {item.addOns.length > 0 && (
                        <span className="block text-[#57534E]">
                          + {item.addOns.join(', ')}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[11px] text-[#57534E]">
                  Sender Privacy:{' '}
                  <span className="font-semibold text-[#1C1917]">
                    {order.isAnonymous ? 'ANONYMOUS (Do not disclose)' : order.senderName}
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}