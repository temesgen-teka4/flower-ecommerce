'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { submitRiderDropOffProof } from '@/lib/api';

interface RiderTripStop {
  tripToken: string;
  orderNumber: string;
  windowLabel: string;
  zoneName: string;
  recipientName: string;
  recipientPhone: string;
  deliveryAddress: string;
  landmark?: string;
  handoffRule: 'HAND_TO_RECIPIENT' | 'LEAVE_AT_DOOR' | 'CALL_ON_ARRIVAL';
  arrangementSummary: string;
  isAnonymousGift: boolean;
}

const SAMPLE_TRIPS: Record<string, RiderTripStop> = {
  'trip-482910-bole': {
    tripToken: 'trip-482910-bole',
    orderNumber: 'PS-482910',
    windowLabel: 'Today · 2:30 PM – 5:30 PM EAT',
    zoneName: 'Bole & Airport Area',
    recipientName: 'Hanna Tadesse',
    recipientPhone: '+251911889900',
    deliveryAddress: 'Bole Medhanialem, Harmony Building, 4th Floor',
    landmark: 'Next to Edna Mall main entrance',
    handoffRule: 'CALL_ON_ARRIVAL',
    arrangementSummary: '1× Velvet Crimson Roses (Deluxe, 18 stems) + Glass Vase',
    isAnonymousGift: false,
  },
  'trip-482914-cmc': {
    tripToken: 'trip-482914-cmc',
    orderNumber: 'PS-482914',
    windowLabel: 'Today · 2:30 PM – 5:30 PM EAT',
    zoneName: 'CMC & Megenagna',
    recipientName: 'Betelhem Girma',
    recipientPhone: '+251913776655',
    deliveryAddress: 'CMC Michael, Sunshine Real Estate Compound, Villa 12',
    landmark: 'Behind CMC Square',
    handoffRule: 'HAND_TO_RECIPIENT',
    arrangementSummary: '1× Sunlit Meadow Mix (Standard, 14 stems) + Chocolates',
    isAnonymousGift: true,
  },
};

const HANDOFF_BADGE: Record<RiderTripStop['handoffRule'], string> = {
  HAND_TO_RECIPIENT: 'Hand directly to recipient',
  CALL_ON_ARRIVAL: 'Call recipient when arriving',
  LEAVE_AT_DOOR: 'Leave at reception / door if agreed',
};

function getTripByToken(rawToken: string): RiderTripStop {
  const token = decodeURIComponent(rawToken).trim();
  if (SAMPLE_TRIPS[token]) {
    return SAMPLE_TRIPS[token];
  }

  return {
    tripToken: token,
    orderNumber: 'PS-482900',
    windowLabel: 'Today · 2:30 PM – 5:30 PM EAT',
    zoneName: 'Bole & Airport Area',
    recipientName: 'Recipient Contact',
    recipientPhone: '+251911000000',
    deliveryAddress: 'Bole Sub-City, Addis Ababa',
    landmark: 'Confirm gate / building reception on arrival',
    handoffRule: 'CALL_ON_ARRIVAL',
    arrangementSummary: '1× Hand-Tied Seasonal Bouquet',
    isAnonymousGift: false,
  };
}

export default function RiderTripPage({
  tripToken,
}: {
  tripToken: string;
}) {
  const trip = getTripByToken(tripToken);

  const [recipientReceived, setRecipientReceived] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(
    undefined
  );
  const [photoName, setPhotoName] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deliveredAt, setDeliveredAt] = useState<string | null>(null);

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoName(file.name);
    setErrorMsg(null);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmitProof(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!photoDataUrl) {
      setErrorMsg('Please attach or capture a drop-off photo before completing.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitRiderDropOffProof({
        tripToken: trip.tripToken,
        recipientReceived,
        notes: notes.trim() || undefined,
        photoDataUrl,
      });
      setDeliveredAt(res.deliveredAt);
    } catch (err) {
      // Fallback confirmation in local dev if /api/rider/[tripToken]/proof is not yet wired
      if (process.env.NODE_ENV !== 'production') {
        setDeliveredAt(new Date().toISOString());
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Could not submit drop-off proof.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  const sanitizedTel = trip.recipientPhone.replace(/[^\d+]/g, '');

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917]">
      {/* Mobile Courier Header */}
      <header className="sticky top-0 z-20 border-b border-[#E7E5E4] bg-[#1E3A2F] text-white">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3.5">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#FAF8F5]/80">
              Rider Drop-Off Stop
            </p>
            <h1 className="text-lg font-bold tracking-tight">
              {trip.orderNumber} · {trip.zoneName}
            </h1>
          </div>

          <Link
            href="/admin/dispatch"
            className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
          >
            Dispatch Board
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-xl space-y-5 px-4 py-6">
        {/* Delivery Window & Arrangement Card */}
        <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-md bg-[#F1F3EE] px-2.5 py-1 text-xs font-semibold text-[#1E3A2F]">
              {trip.windowLabel}
            </span>
            <span className="rounded-md border border-[#C85A32]/30 bg-[#C85A32]/10 px-2.5 py-1 text-xs font-semibold text-[#C85A32]">
              {HANDOFF_BADGE[trip.handoffRule]}
            </span>
          </div>

          <p className="text-sm font-semibold text-[#1C1917]">
            {trip.arrangementSummary}
          </p>

          {trip.isAnonymousGift && (
            <p className="rounded-lg bg-[#FAF8F5] px-3 py-2 text-xs text-[#57534E]">
              Anonymous gift: if asked, say blooms were sent as a surprise gift
              without disclosing sender identity.
            </p>
          )}
        </section>

        {/* Recipient, Landmark & One-Tap Call */}
        <section className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
                Recipient
              </p>
              <p className="mt-0.5 text-base font-bold text-[#1C1917]">
                {trip.recipientName}
              </p>
              <p className="font-mono text-xs text-[#57534E]">
                {trip.recipientPhone}
              </p>
            </div>

            <a
              href={`tel:${sanitizedTel}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E3A2F] px-4 py-2.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#142820]"
            >
              <span>Call Recipient</span>
            </a>
          </div>

          <div className="rounded-xl bg-[#FAF8F5] p-3.5 text-xs space-y-1.5">
            <p className="text-[#1C1917]">
              <span className="font-semibold">Drop-Off Address:</span>{' '}
              {trip.deliveryAddress}
            </p>
            {trip.landmark && (
              <p className="text-[#1E3A2F] font-medium">
                <span className="font-semibold text-[#1C1917]">Landmark:</span>{' '}
                {trip.landmark}
              </p>
            )}
          </div>
        </section>

        {/* Drop-Off Photo Proof Form */}
        {deliveredAt ? (
          <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-2">
            <p className="text-base font-bold text-emerald-950">
              Drop-Off Confirmed for {trip.orderNumber}
            </p>
            <p className="text-xs text-emerald-900">
              Logged at {new Date(deliveredAt).toLocaleTimeString()} · Photo
              proof attached.
            </p>
            {photoDataUrl && (
              <div className="mx-auto mt-3 max-w-xs overflow-hidden rounded-xl border border-emerald-200 bg-white">
                <Image
                  src={photoDataUrl}
                  alt="Submitted drop-off proof"
                  width={320}
                  height={176}
                  unoptimized
                  className="h-44 w-full object-cover"
                />
              </div>
            )}
          </section>
        ) : (
          <form
            onSubmit={handleSubmitProof}
            className="rounded-2xl border border-[#E7E5E4] bg-white p-5 space-y-4"
          >
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#1C1917]">
              Drop-Off Photo Proof
            </h2>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#1E3A2F]/35 bg-[#FAF8F5] px-4 py-6 text-center transition hover:bg-[#F1F3EE]">
              <span className="text-xs font-semibold text-[#1E3A2F]">
                {photoName
                  ? `Selected: ${photoName}`
                  : 'Tap to Take Photo or Choose Drop-Off Image'}
              </span>
              <span className="mt-1 text-[11px] text-[#57534E]">
                Shows arrangement handed over or placed at approved spot
              </span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoChange}
                className="sr-only"
              />
            </label>

            {photoDataUrl && (
              <div className="overflow-hidden rounded-xl border border-[#E7E5E4] bg-[#FAF8F5]">
                <Image
                  src={photoDataUrl}
                  alt="Drop-off photo preview"
                  width={800}
                  height={600}
                  unoptimized
                  className="max-h-60 w-full object-cover"
                />
              </div>
            )}

            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#1C1917]">
              <input
                type="checkbox"
                checked={recipientReceived}
                onChange={(e) => setRecipientReceived(e.target.checked)}
                className="h-4 w-4 rounded accent-[#1E3A2F]"
              />
              Recipient or authorized contact received the flowers in good
              condition
            </label>

            <div>
              <label className="block text-xs font-medium text-[#57534E]">
                Delivery Notes (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Handed to recipient at lobby reception"
                className="mt-1 w-full rounded-lg border border-[#E7E5E4] bg-[#FAF8F5] px-3 py-2 text-xs text-[#1C1917]"
              />
            </div>

            {errorMsg && (
              <p className="rounded-lg border border-[#C85A32]/30 bg-[#C85A32]/10 px-3 py-2 text-xs font-medium text-[#C85A32]">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#1E3A2F] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#142820] disabled:opacity-50"
            >
              {submitting ? 'Submitting Proof...' : 'Complete Drop-Off'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}