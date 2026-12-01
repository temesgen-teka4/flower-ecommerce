'use client';

import type { FulfillmentOrderRecord } from './OrderFulfillmentCard';

interface PrintableCardSheetProps {
  order: FulfillmentOrderRecord | null;
  onClose: () => void;
}

const HANDOFF_COPY: Record<FulfillmentOrderRecord['handoffRule'], string> = {
  HAND_TO_RECIPIENT: 'Hand directly to recipient',
  CALL_ON_ARRIVAL: 'Call recipient upon arrival',
  LEAVE_AT_DOOR: 'Leave at reception / door if agreed',
};

export function PrintableCardSheet({
  order,
  onClose,
}: PrintableCardSheetProps) {
  if (!order) return null;

  return (
    <>
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-enclosure-sheet,
          #printable-enclosure-sheet * {
            visibility: visible;
          }
          #printable-enclosure-sheet {
            position: fixed;
            inset: 0;
            width: 100%;
            padding: 16mm;
            background: #ffffff;
            border: none;
            box-shadow: none;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
        <div
          id="printable-enclosure-sheet"
          className="w-full max-w-2xl rounded-2xl border border-[#E7E5E4] bg-white p-6 shadow-xl sm:p-8"
        >
          {/* Screen Controls */}
          <div className="no-print mb-6 flex items-center justify-between border-b border-[#E7E5E4] pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1E3A2F]">
                Enclosure Card &amp; Rider Tag
              </p>
              <p className="text-xs text-[#57534E]">
                {order.isAnonymous
                  ? 'Anonymous gifting active: sender name is masked on the card.'
                  : `Sender printed on card: ${order.senderName}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-lg bg-[#1E3A2F] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#142820]"
              >
                Print Sheet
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

          {/* Enclosure Card */}
          <div className="rounded-xl border-2 border-[#1E3A2F]/30 bg-[#FAF8F5] p-6 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#1E3A2F]">
              Petals &amp; Stem · Enclosure Card
            </p>
            <p className="mt-2 text-xs text-[#57534E]">
              To{' '}
              <span className="font-semibold text-[#1C1917]">
                {order.recipientName}
              </span>
            </p>

            <blockquote className="mx-auto my-6 max-w-md font-serif-editorial text-2xl italic leading-relaxed text-[#1C1917]">
              {order.giftMessage.trim()
                ? `“${order.giftMessage.trim()}”`
                : '“Fresh blooms sent with warmth.”'}
            </blockquote>

            <p className="text-sm font-medium text-[#1C1917]">
              {order.isAnonymous
                ? 'With warm wishes'
                : `With love, ${order.senderName}`}
            </p>
          </div>

          {/* Detachable Rider & Florist Tag */}
          <div className="my-5 flex items-center gap-3 text-[10px] font-semibold uppercase tracking-widest text-[#57534E]">
            <div className="h-px flex-1 border-t border-dashed border-[#A8A29E]" />
            <span>Detach for Courier &amp; Bench</span>
            <div className="h-px flex-1 border-t border-dashed border-[#A8A29E]" />
          </div>

          <div className="rounded-xl border border-[#E7E5E4] bg-white p-5 text-xs text-[#1C1917]">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E7E5E4] pb-3">
              <div>
                <p className="text-base font-bold">{order.orderNumber}</p>
                <p className="text-[#57534E]">
                  {order.deliveryDateLabel} ·{' '}
                  <span className="font-semibold text-[#1C1917]">
                    {order.windowLabel}
                  </span>
                </p>
              </div>
              <span className="rounded-md bg-[#F1F3EE] px-2.5 py-1 font-semibold text-[#1E3A2F]">
                {order.zoneName}
              </span>
            </div>

            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
                  Recipient &amp; Drop-Off
                </p>
                <p className="mt-1 font-semibold">{order.recipientName}</p>
                <p className="font-mono text-xs">{order.recipientPhone}</p>
                <p className="mt-1 text-[#57534E]">{order.deliveryAddress}</p>
                {order.landmark && (
                  <p className="mt-0.5 text-[#57534E]">
                    <span className="font-medium text-[#1C1917]">Landmark:</span>{' '}
                    {order.landmark}
                  </p>
                )}
                <p className="mt-1 font-medium text-[#1E3A2F]">
                  {HANDOFF_COPY[order.handoffRule]}
                </p>
              </div>

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#57534E]">
                  Arrangement &amp; Privacy
                </p>
                <ul className="mt-1 space-y-1">
                  {order.items.map((item) => (
                    <li key={item.id}>
                      <span className="font-semibold">
                        {item.quantity}× {item.bouquetName}
                      </span>{' '}
                      ({item.tierName}, {item.stemCount} stems)
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[11px] text-[#57534E]">
                  Sender:{' '}
                  <span className="font-semibold text-[#1C1917]">
                    {order.isAnonymous ? 'ANONYMOUS' : order.senderName}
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