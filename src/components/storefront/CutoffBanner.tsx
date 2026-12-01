'use client';

import { useEffect, useState } from 'react';

interface CutoffSnapshot {
  isSameDayOpen: boolean;
  countdownText: string;
}

function getEatCutoffSnapshot(): CutoffSnapshot {
  // Build current clock anchored to Addis Ababa (EAT / UTC+3)
  const eatNow = new Date(
    new Date().toLocaleString('en-US', { timeZone: 'Africa/Addis_Ababa' })
  );

  const cutoff = new Date(eatNow);
  cutoff.setHours(14, 0, 0, 0); // 2:00 PM EAT

  const diffMs = cutoff.getTime() - eatNow.getTime();

  if (diffMs <= 0) {
    return {
      isSameDayOpen: false,
      countdownText: '00h 00m 00s',
    };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, '0');

  return {
    isSameDayOpen: true,
    countdownText: `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`,
  };
}

export function CutoffBanner() {
  const [snapshot, setSnapshot] = useState<CutoffSnapshot>(() =>
    getEatCutoffSnapshot()
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSnapshot(getEatCutoffSnapshot());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="border-b border-[#1E3A2F]/15 bg-[#1E3A2F] text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
        {snapshot.isSameDayOpen ? (
          <>
            <p className="font-medium">
              <span className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-400" />
              Same-day flower delivery in Addis Ababa closes at{' '}
              <span className="font-semibold">2:00 PM EAT</span>.
            </p>
            <p className="font-mono text-[11px] font-semibold tracking-wide text-[#FAF8F5]">
              Order within {snapshot.countdownText}
            </p>
          </>
        ) : (
          <>
            <p className="font-medium">
              Today&apos;s <span className="font-semibold">2:00 PM EAT</span>{' '}
              same-day cut-off has passed —{' '}
              <span className="underline">
                next-day morning &amp; afternoon windows are open
              </span>
              .
            </p>
            <p className="text-[11px] text-[#FAF8F5]/80">
              Fresh stems cut to order · EAT (UTC+3)
            </p>
          </>
        )}
      </div>
    </div>
  );
}