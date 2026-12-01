'use client';

import { useEffect, useState } from 'react';
import { formatMoney } from '@/lib/money';
import type {
  DeliverySlotOption,
  DeliveryZoneOption,
} from '@/store/checkoutStore';

const ZONES: DeliveryZoneOption[] = [
  {
    id: 'zone-bole',
    name: 'Bole & Airport Area',
    feeCents: 25000,
    estimatedMinutes: 45,
  },
  {
    id: 'zone-cmc',
    name: 'CMC & Megenagna',
    feeCents: 30000,
    estimatedMinutes: 55,
  },
  {
    id: 'zone-piassa-kazanchis',
    name: 'Kazanchis, Piassa & Sarbet',
    feeCents: 35000,
    estimatedMinutes: 60,
  },
];

const FALLBACK_SLOTS: DeliverySlotOption[] = [
  {
    id: 'slot-today-pm',
    dateISO: new Date().toISOString().slice(0, 10),
    windowLabel: 'Today · 2:30 PM – 5:30 PM EAT',
    remainingCapacity: 5,
    isCutOffPassed: false,
  },
  {
    id: 'slot-today-eve',
    dateISO: new Date().toISOString().slice(0, 10),
    windowLabel: 'Today · 5:30 PM – 8:00 PM EAT',
    remainingCapacity: 3,
    isCutOffPassed: false,
  },
  {
    id: 'slot-tomorrow-am',
    dateISO: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    windowLabel: 'Tomorrow · 9:00 AM – 12:30 PM EAT',
    remainingCapacity: 12,
    isCutOffPassed: false,
  },
  {
    id: 'slot-tomorrow-pm',
    dateISO: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    windowLabel: 'Tomorrow · 1:00 PM – 4:30 PM EAT',
    remainingCapacity: 9,
    isCutOffPassed: false,
  },
];

interface DeliverySlotPickerProps {
  selectedZone: DeliveryZoneOption | null;
  selectedSlot: DeliverySlotOption | null;
  onSelectZone: (zone: DeliveryZoneOption) => void;
  onSelectSlot: (slot: DeliverySlotOption) => void;
  zoneError?: string;
  slotError?: string;
}

export function DeliverySlotPicker({
  selectedZone,
  selectedSlot,
  onSelectZone,
  onSelectSlot,
  zoneError,
  slotError,
}: DeliverySlotPickerProps) {
  const [slots, setSlots] = useState<DeliverySlotOption[]>(FALLBACK_SLOTS);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    async function loadSlots() {
      if (!selectedZone) return;
      setLoadingSlots(true);
      try {
        const res = await fetch(
          `/api/slots?zoneId=${encodeURIComponent(selectedZone.id)}`
        );
        if (!res.ok) throw new Error('Slots API unavailable');
        const data = await res.json();
        if (active && Array.isArray(data.slots) && data.slots.length > 0) {
          setSlots(data.slots);
        }
      } catch {
        if (active) {
          setSlots(FALLBACK_SLOTS);
        }
      } finally {
        if (active) setLoadingSlots(false);
      }
    }
    loadSlots();
    return () => {
      active = false;
    };
  }, [selectedZone]);

  return (
    <div className="space-y-6">
      {/* Delivery Zone */}
      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wider text-[#1C1917]">
          Delivery Zone
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {ZONES.map((zone) => {
            const active = selectedZone?.id === zone.id;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => onSelectZone(zone)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-[#1E3A2F] bg-[#F1F3EE] ring-1 ring-[#1E3A2F]'
                    : 'border-[#E7E5E4] bg-white hover:border-[#1E3A2F]/50'
                }`}
              >
                <p className="text-sm font-semibold text-[#1C1917]">{zone.name}</p>
                <p className="mt-1 text-xs text-[#57534E]">
                  Est. {zone.estimatedMinutes} min transit
                </p>
                <p className="mt-2 text-xs font-semibold tabular-nums text-[#1E3A2F]">
                  {formatMoney(zone.feeCents)}
                </p>
              </button>
            );
          })}
        </div>
        {zoneError && (
          <p className="mt-1.5 text-xs font-medium text-[#C85A32]">
            {zoneError}
          </p>
        )}
      </div>

      {/* Delivery Time Window */}
      <div>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-[#1C1917]">
            Delivery Date &amp; Time Window
          </h3>
          {loadingSlots && (
            <span className="text-xs text-[#57534E]">Checking availability…</span>
          )}
        </div>

        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {slots.map((slot) => {
            const soldOut = slot.remainingCapacity <= 0 || Boolean(slot.isCutOffPassed);
            const active = selectedSlot?.id === slot.id;
            return (
              <button
                key={slot.id}
                type="button"
                disabled={soldOut}
                onClick={() => onSelectSlot(slot)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  soldOut
                    ? 'cursor-not-allowed border-[#E7E5E4] bg-[#FAF8F5] opacity-50'
                    : active
                      ? 'border-[#1E3A2F] bg-[#F1F3EE] ring-1 ring-[#1E3A2F]'
                      : 'border-[#E7E5E4] bg-white hover:border-[#1E3A2F]/50'
                }`}
              >
                <p className="text-sm font-semibold text-[#1C1917]">
                  {slot.windowLabel}
                </p>
                <p className="mt-1 text-xs text-[#57534E]">
                  {slot.isCutOffPassed
                    ? 'Same-day cut-off passed'
                    : slot.remainingCapacity <= 0
                      ? 'Window full'
                      : `${slot.remainingCapacity} delivery spots left`}
                </p>
              </button>
            );
          })}
        </div>
        {slotError && (
          <p className="mt-1.5 text-xs font-medium text-[#C85A32]">
            {slotError}
          </p>
        )}
      </div>
    </div>
  );
}