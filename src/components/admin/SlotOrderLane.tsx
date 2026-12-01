'use client';

import type { ReactNode } from 'react';

interface SlotOrderLaneProps {
  windowLabel: string;
  orderCount: number;
  totalStems: number;
  children: ReactNode;
}

export function SlotOrderLane({
  windowLabel,
  orderCount,
  totalStems,
  children,
}: SlotOrderLaneProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7E5E4] pb-2.5">
        <h2 className="text-lg font-semibold text-[#1C1917]">{windowLabel}</h2>

        <div className="flex items-center gap-3 text-xs text-[#57534E]">
          <span className="rounded-md border border-[#E7E5E4] bg-white px-2.5 py-1 font-semibold text-[#1C1917]">
            {orderCount} {orderCount === 1 ? 'order' : 'orders'}
          </span>
          <span className="rounded-md bg-[#F1F3EE] px-2.5 py-1 font-semibold text-[#1E3A2F]">
            {totalStems} total stems
          </span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">{children}</div>
    </section>
  );
}