'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatMoney } from '@/lib/money';

interface ZoneSetting {
  id: string;
  name: string;
  feeEtb: number;
  active: boolean;
}

interface SlotCapSetting {
  id: string;
  label: string;
  maxOrders: number;
}

export default function AdminSettingsPage() {
  const [sameDayCutoffHour, setSameDayCutoffHour] = useState<string>('14:00');
  const [sameDayPaused, setSameDayPaused] = useState<boolean>(false);
  const [softHoldMinutes, setSoftHoldMinutes] = useState<number>(15);
  const [holidaySurgePercent, setHolidaySurgePercent] = useState<number>(0);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  const [zones, setZones] = useState<ZoneSetting[]>([
    { id: 'zone-bole', name: 'Bole & Airport Area', feeEtb: 250, active: true },
    { id: 'zone-cmc', name: 'CMC & Megenagna', feeEtb: 300, active: true },
    { id: 'zone-piassa-kazanchis', name: 'Kazanchis, Piassa & Sarbet', feeEtb: 350, active: true },
  ]);

  const [slotCaps, setSlotCaps] = useState<SlotCapSetting[]>([
    { id: 'am', label: 'Morning Window (9:00 AM – 12:30 PM EAT)', maxOrders: 12 },
    { id: 'pm', label: 'Afternoon Window (1:00 PM – 5:30 PM EAT)', maxOrders: 10 },
    { id: 'eve', label: 'Evening Window (5:30 PM – 8:00 PM EAT)', maxOrders: 8 },
  ]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      <header className="border-b border-[#E7E5E4] bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1E3A2F]">
              Petals &amp; Stem · Store Operations Config
            </p>
            <h1 className="font-serif-editorial text-2xl font-semibold sm:text-3xl">
              Cut-Off Times, Slot Caps &amp; Zones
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
              href="/admin/dispatch"
              className="rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 hover:bg-[#F1F3EE]"
            >
              Dispatch
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <form onSubmit={handleSave} className="space-y-6">
          {/* Same-Day & Checkout Hold Rules */}
          <section className="rounded-2xl border border-[#E7E5E4] bg-white p-6 space-y-5">
            <h2 className="text-base font-semibold">
              Same-Day Cut-Off &amp; Soft-Hold Rules
            </h2>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[#57534E]">
                  Daily Same-Day Cut-Off (EAT)
                </label>
                <input
                  type="time"
                  value={sameDayCutoffHour}
                  onChange={(e) => setSameDayCutoffHour(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E]">
                  Checkout Slot Soft-Hold (Minutes)
                </label>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={softHoldMinutes}
                  onChange={(e) => setSoftHoldMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E]">
                  Peak Holiday Adjustment (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={holidaySurgePercent}
                  onChange={(e) => setHolidaySurgePercent(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#1C1917]">
              <input
                type="checkbox"
                checked={sameDayPaused}
                onChange={(e) => setSameDayPaused(e.target.checked)}
                className="h-4 w-4 rounded accent-[#C85A32]"
              />
              Emergency pause all same-day orders immediately
            </label>
          </section>

          {/* Daily Delivery Window Capacity Caps */}
          <section className="rounded-2xl border border-[#E7E5E4] bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold">
              Maximum Orders per Delivery Window
            </h2>
            <div className="space-y-3">
              {slotCaps.map((slot) => (
                <div
                  key={slot.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAF8F5] p-3.5"
                >
                  <span className="text-sm font-medium">{slot.label}</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={slot.maxOrders}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setSlotCaps((prev) =>
                          prev.map((s) =>
                            s.id === slot.id ? { ...s, maxOrders: val } : s
                          )
                        );
                      }}
                      className="w-20 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-right text-sm font-semibold tabular-nums"
                    />
                    <span className="text-xs text-[#57534E]">orders</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Delivery Zone Fees */}
          <section className="rounded-2xl border border-[#E7E5E4] bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold">
              Delivery Zones &amp; Courier Fees
            </h2>
            <div className="space-y-3">
              {zones.map((zone) => (
                <div
                  key={zone.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAF8F5] p-3.5"
                >
                  <label className="flex items-center gap-2.5 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={zone.active}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setZones((prev) =>
                          prev.map((z) =>
                            z.id === zone.id ? { ...z, active: checked } : z
                          )
                        );
                      }}
                      className="h-4 w-4 rounded accent-[#1E3A2F]"
                    />
                    {zone.name}
                  </label>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      step={10}
                      value={zone.feeEtb}
                      onChange={(e) => {
                        const feeEtb = Number(e.target.value);
                        setZones((prev) =>
                          prev.map((z) =>
                            z.id === zone.id ? { ...z, feeEtb } : z
                          )
                        );
                      }}
                      className="w-24 rounded-lg border border-[#E7E5E4] bg-white px-2.5 py-1.5 text-right text-sm font-semibold tabular-nums"
                    />
                    <span className="text-xs text-[#57534E]">
                      ETB ({formatMoney(zone.feeEtb * 100)})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <div className="flex items-center justify-end gap-3">
            {savedNotice && (
              <span className="text-xs font-semibold text-[#1E3A2F]">
                Operations settings updated.
              </span>
            )}
            <button
              type="submit"
              className="rounded-lg bg-[#1E3A2F] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#142820]"
            >
              Save Operations Settings
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}