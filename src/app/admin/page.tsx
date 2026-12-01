'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  SlotOrderLanesheet,
  type FulfillmentStatus,
  type LaneOrderDTO,
} from '@/components/admin/SlotOrderLanesheet';
import { formatMoney } from '@/lib/money';

interface AdminOrdersResponse {
  orders?: LaneOrderDTO[];
  sameDayPaused?: boolean;
}

const STATUS_FILTER_OPTIONS: Array<{
  value: 'ALL' | FulfillmentStatus;
  label: string;
}> = [
  { value: 'ALL', label: 'All Orders' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'IN_PREP', label: 'In Prep' },
  { value: 'READY_FOR_DISPATCH', label: 'Ready for Dispatch' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'PENDING_PAYMENT', label: 'Pending Payment' },
];

function PrintableCard({
  order,
  onClose,
}: {
  order: LaneOrderDTO | null;
  onClose: () => void;
}) {
  if (!order) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:static print:block print:bg-white print:p-0">
      <section className="w-full max-w-md rounded-xl bg-white p-6 text-[#1C1917] print:max-w-none print:rounded-none print:p-0">
        <button
          type="button"
          onClick={onClose}
          className="mb-6 rounded-lg border px-3 py-2 text-sm print:hidden"
        >
          Close
        </button>
        <h2 className="text-xl font-bold">Order {order.id}</h2>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <dt className="font-semibold">Delivery date</dt>
          <dd>{order.deliveryDate}</dd>
          <dt className="font-semibold">Delivery slot</dt>
          <dd>{order.deliverySlotLabel}</dd>
          <dt className="font-semibold">Status</dt>
          <dd>{order.status}</dd>
          <dt className="font-semibold">Total</dt>
          <dd>{formatMoney(order.totalCents, 'ETB')}</dd>
        </dl>
      </section>
    </div>
  );
}

export default function AdminFulfillmentPage() {
  const [orders, setOrders] = useState<LaneOrderDTO[]>([]);
  const [resolvedKey, setResolvedKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | FulfillmentStatus>(
    'ALL'
  );
  const [selectedDate, setSelectedDate] = useState<string>('ALL');
  const [sameDayPaused, setSameDayPaused] = useState<boolean>(false);
  const [togglingPause, setTogglingPause] = useState<boolean>(false);
  const [printableOrder, setPrintableOrder] = useState<LaneOrderDTO | null>(
    null
  );

  const filterKey = `${selectedDate}|${statusFilter}`;
  const loading = resolvedKey !== filterKey;

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (selectedDate !== 'ALL') {
      params.set('deliveryDate', selectedDate);
    }
    if (statusFilter !== 'ALL') {
      params.set('status', statusFilter);
    }

    const query = params.toString();
    const url = query ? `/api/admin/orders?${query}` : '/api/admin/orders';

    fetch(url, { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json()) as AdminOrdersResponse & {
          message?: string;
        };
        if (!res.ok) {
          throw new Error(data?.message ?? 'Unable to load fulfillment queue.');
        }

        const list = Array.isArray(data.orders) ? data.orders : [];
        setErrorMsg(null);
        setOrders(list);
        if (typeof data.sameDayPaused === 'boolean') {
          setSameDayPaused(data.sameDayPaused);
        }
        setResolvedKey(filterKey);
      })
      .catch((err) => {
        if ((err as Error)?.name === 'AbortError') return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Unable to load fulfillment orders.'
        );
        setResolvedKey(filterKey);
      });

    return () => controller.abort();
  }, [filterKey, selectedDate, statusFilter]);

  const availableDates = useMemo(() => {
    const unique = new Set<string>();
    for (const order of orders) {
      if (order.deliveryDate) {
        unique.add(order.deliveryDate);
      }
    }
    return Array.from(unique).sort();
  }, [orders]);

  const groupedLanes = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        deliveryDate: string;
        slotLabel: string;
        orders: LaneOrderDTO[];
      }
    >();

    for (const order of orders) {
      const key = `${order.deliveryDate}__${order.deliverySlotLabel}`;
      const existing = map.get(key);
      if (existing) {
        existing.orders.push(order);
      } else {
        map.set(key, {
          key,
          deliveryDate: order.deliveryDate,
          slotLabel: order.deliverySlotLabel,
          orders: [order],
        });
      }
    }

    return Array.from(map.values());
  }, [orders]);

  const metrics = useMemo(() => {
    const totalRevenueCents = orders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalCents, 0);
    const activePrepCount = orders.filter(
      (o) => o.status === 'CONFIRMED' || o.status === 'IN_PREP'
    ).length;
    const readyCount = orders.filter(
      (o) => o.status === 'READY_FOR_DISPATCH' || o.status === 'OUT_FOR_DELIVERY'
    ).length;

    return {
      totalOrders: orders.length,
      activePrepCount,
      readyCount,
      totalRevenueCents,
    };
  }, [orders]);

  async function handleStatusChange(
    orderId: string,
    nextStatus: FulfillmentStatus
  ) {
    setErrorMsg(null);
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErrorMsg(
        payload?.message ?? 'Could not update order fulfillment status.'
      );
      return;
    }

    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId ? { ...order, status: nextStatus } : order
      )
    );
    setPrintableOrder((current) =>
      current && current.id === orderId
        ? { ...current, status: nextStatus }
        : current
    );
  }

  async function handleToggleSameDayPause() {
    const nextPaused = !sameDayPaused;
    setTogglingPause(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/admin/settings/same-day-pause', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paused: nextPaused }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          payload?.message ?? 'Failed to update same-day delivery state.'
        );
      }
      setSameDayPaused(nextPaused);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to toggle same-day cut-off state.'
      );
    } finally {
      setTogglingPause(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      {/* Admin Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E7E5E4] bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/admin"
              className="font-serif-editorial text-2xl font-semibold tracking-tight text-[#1E3A2F]"
            >
              Petals &amp; Stem · Studio Queue
            </Link>
            <nav className="flex items-center gap-4 text-xs font-semibold text-[#57534E]">
              <Link href="/admin" className="text-[#1E3A2F]">
                Slot Queue
              </Link>
              <Link
                href="/admin/prep"
                className="transition hover:text-[#1C1917]"
              >
                Cooler &amp; Prep
              </Link>
              <Link
                href="/shop"
                className="transition hover:text-[#1C1917]"
              >
                Storefront
              </Link>
            </nav>
          </div>

          <button
            type="button"
            disabled={togglingPause}
            onClick={handleToggleSameDayPause}
            className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 ${
              sameDayPaused
                ? 'border-[#C85A32] bg-[#C85A32] text-white hover:bg-[#a84824]'
                : 'border-[#E7E5E4] bg-[#FAF8F5] text-[#1C1917] hover:bg-[#F1F3EE]'
            }`}
          >
            {togglingPause
              ? 'Updating...'
              : sameDayPaused
                ? 'Same-Day Delivery Paused · Resume'
                : 'Pause Same-Day Delivery'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 print:hidden">
        {/* Operational Summary Strip */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
              Orders in Queue
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1C1917]">
              {metrics.totalOrders}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
              Confirmed / In Prep
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1E3A2F]">
              {metrics.activePrepCount}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
              Ready / Out for Delivery
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1C1917]">
              {metrics.readyCount}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#57534E]">
              Active Queue Value
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[#1E3A2F]">
              {formatMoney(metrics.totalRevenueCents, 'ETB')}
            </p>
          </div>
        </section>

        {/* Filter Controls */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E7E5E4] bg-white p-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTER_OPTIONS.map((opt) => {
              const active = statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatusFilter(opt.value)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#1E3A2F] text-white'
                      : 'border border-[#E7E5E4] bg-[#FAF8F5] text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="admin-delivery-date"
              className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]"
            >
              Date
            </label>
            <select
              id="admin-delivery-date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-[#1C1917]"
            >
              <option value="ALL">All Dates</option>
              {availableDates.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </section>

        {errorMsg && (
          <div className="rounded-xl border border-[#C85A32]/40 bg-orange-50 px-4 py-3 text-xs font-semibold text-[#C85A32]">
            {errorMsg}
          </div>
        )}

        {/* Slot Lanes */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((idx) => (
              <div
                key={idx}
                className="h-56 animate-pulse rounded-2xl border border-[#E7E5E4] bg-white p-5"
              />
            ))}
          </div>
        ) : groupedLanes.length === 0 ? (
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-12 text-center">
            <h2 className="font-serif-editorial text-2xl font-semibold text-[#1C1917]">
              No orders in this fulfillment view
            </h2>
            <p className="mt-1 text-xs text-[#57534E]">
              Switch status filters or date selection to inspect upcoming Addis
              Ababa delivery windows.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedLanes.map((lane) => (
              <SlotOrderLanesheet
                key={lane.key}
                slotLabel={lane.slotLabel}
                deliveryDate={lane.deliveryDate}
                orders={lane.orders}
                onSelectOrderForPrint={(order) => setPrintableOrder(order)}
                onStatusChange={handleStatusChange}
              />
            ))}
          </div>
        )}
      </main>

      <PrintableCard
        order={printableOrder}
        onClose={() => setPrintableOrder(null)}
      />
    </div>
  );
}