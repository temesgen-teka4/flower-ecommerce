'use client';

import { useState } from 'react';
import Link from 'next/link';

interface RiderOption {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
}

interface DispatchStop {
  id: string;
  orderNumber: string;
  tripToken: string;
  windowLabel: string;
  zoneName: string;
  recipientName: string;
  recipientPhone: string;
  deliveryAddress: string;
  landmark?: string;
  assignedRiderId: string;
  dispatched: boolean;
}

const RIDERS: RiderOption[] = [
  { id: 'r-1', name: 'Biruk Tadesse', phone: '+251911334455', vehicle: 'Motorbike' },
  { id: 'r-2', name: 'Henok Solomon', phone: '+251912667788', vehicle: 'Motorbike' },
  { id: 'r-3', name: 'Nahom Girma', phone: '+251913990011', vehicle: 'Compact Van' },
];

const INITIAL_STOPS: DispatchStop[] = [
  {
    id: 'ord-101',
    orderNumber: 'PS-482910',
    tripToken: 'trip-482910-bole',
    windowLabel: '2:30 PM – 5:30 PM EAT',
    zoneName: 'Bole & Airport Area',
    recipientName: 'Hanna Tadesse',
    recipientPhone: '+251911889900',
    deliveryAddress: 'Bole Medhanialem, Harmony Building, 4th Floor',
    landmark: 'Next to Edna Mall main entrance',
    assignedRiderId: 'r-1',
    dispatched: false,
  },
  {
    id: 'ord-102',
    orderNumber: 'PS-482914',
    tripToken: 'trip-482914-cmc',
    windowLabel: '2:30 PM – 5:30 PM EAT',
    zoneName: 'CMC & Megenagna',
    recipientName: 'Betelhem Girma',
    recipientPhone: '+251913776655',
    deliveryAddress: 'CMC Michael, Sunshine Compound, Villa 12',
    landmark: 'Behind CMC Square',
    assignedRiderId: '',
    dispatched: false,
  },
  {
    id: 'ord-104',
    orderNumber: 'PS-482935',
    tripToken: 'trip-482935-bole',
    windowLabel: '5:30 PM – 8:00 PM EAT',
    zoneName: 'Bole & Airport Area',
    recipientName: 'Lidya Solomon',
    recipientPhone: '+251933112233',
    deliveryAddress: 'Bole Atlas, Cape Verde St, Apt 6B',
    landmark: 'Near Shala Park',
    assignedRiderId: 'r-2',
    dispatched: true,
  },
];

export default function AdminDispatchPage() {
  const [stops, setStops] = useState<DispatchStop[]>(INITIAL_STOPS);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  function assignRider(stopId: string, riderId: string) {
    setStops((prev) =>
      prev.map((s) => (s.id === stopId ? { ...s, assignedRiderId: riderId } : s))
    );
  }

  function markDispatched(stopId: string) {
    setStops((prev) =>
      prev.map((s) => (s.id === stopId ? { ...s, dispatched: true } : s))
    );
  }

  async function copyRiderLink(tripToken: string) {
    const url = `${window.location.origin}/rider/${tripToken}`;
    await navigator.clipboard?.writeText(url);
    setCopiedToken(tripToken);
    setTimeout(() => setCopiedToken(null), 2000);
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      <header className="border-b border-[#E7E5E4] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1E3A2F]">
              Petals &amp; Stem · Cold-Chain &amp; Rider Routing
            </p>
            <h1 className="font-serif-editorial text-2xl font-semibold sm:text-3xl">
              Courier Dispatch Board
            </h1>
          </div>

          <nav className="flex items-center gap-2 text-xs font-semibold">
            <Link
              href="/admin"
              className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 hover:bg-[#F1F3EE]"
            >
              Order Queue
            </Link>
            <Link
              href="/admin/prep"
              className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 hover:bg-[#F1F3EE]"
            >
              Stem Prep
            </Link>
            <Link
              href="/admin/settings"
              className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 hover:bg-[#F1F3EE]"
            >
              Settings
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid gap-4 md:grid-cols-2">
          {stops.map((stop) => {
            const rider = RIDERS.find((r) => r.id === stop.assignedRiderId);
            return (
              <article
                key={stop.id}
                className="flex flex-col justify-between rounded-2xl border border-[#E7E5E4] bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-base font-bold">{stop.orderNumber}</p>
                      <p className="text-xs text-[#57534E]">
                        {stop.windowLabel} ·{' '}
                        <span className="font-semibold text-[#1E3A2F]">
                          {stop.zoneName}
                        </span>
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        stop.dispatched
                          ? 'bg-orange-50 text-[#C85A32] border border-[#C85A32]/30'
                          : 'bg-[#F1F3EE] text-[#1E3A2F]'
                      }`}
                    >
                      {stop.dispatched ? 'Out for Delivery' : 'Ready at Bench'}
                    </span>
                  </div>

                  <div className="mt-4 space-y-1 text-xs text-[#57534E]">
                    <p>
                      <span className="font-semibold text-[#1C1917]">Recipient:</span>{' '}
                      {stop.recipientName} ({stop.recipientPhone})
                    </p>
                    <p>
                      <span className="font-semibold text-[#1C1917]">Address:</span>{' '}
                      {stop.deliveryAddress}
                    </p>
                    {stop.landmark && (
                      <p>
                        <span className="font-semibold text-[#1C1917]">Landmark:</span>{' '}
                        {stop.landmark}
                      </p>
                    )}
                  </div>

                  {/* Rider Assignment */}
                  <div className="mt-4">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                      Assigned Courier
                    </label>
                    <select
                      value={stop.assignedRiderId}
                      onChange={(e) => assignRider(stop.id, e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 text-xs font-medium"
                    >
                      <option value="">-- Select Rider --</option>
                      {RIDERS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.vehicle} · {r.phone})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E7E5E4] pt-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyRiderLink(stop.tripToken)}
                      className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold hover:bg-[#F1F3EE]"
                    >
                      {copiedToken === stop.tripToken
                        ? 'Copied Rider Link'
                        : 'Copy Rider Link'}
                    </button>

                    <Link
                      href={`/rider/${stop.tripToken}`}
                      className="text-xs font-semibold text-[#1E3A2F] hover:underline"
                    >
                      Open Trip ↗
                    </Link>
                  </div>

                  {!stop.dispatched && (
                    <button
                      type="button"
                      disabled={!rider}
                      onClick={() => markDispatched(stop.id)}
                      className="rounded-lg bg-[#1E3A2F] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#142820] disabled:opacity-40"
                    >
                      Dispatch Rider
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </main>
    </div>
  );
}