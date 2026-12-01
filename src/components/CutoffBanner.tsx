'use client';

import { useEffect, useState } from 'react';

const EAT_OFFSET_MS = 3 * 60 * 60 * 1000;
const CUTOFF_HOUR_EAT = 14; // 2:00 PM EAT

interface CutoffStatus {
  isSameDayOpen: boolean;
  label: string;
}

function computeCutoffStatus(nowMs: number): CutoffStatus {
  const eatDate = new Date(nowMs + EAT_OFFSET_MS);
  const year = eatDate.getUTCFullYear();
  const month = eatDate.getUTCMonth();
  const day = eatDate.getUTCDate();

  // Today's 2:00 PM EAT expressed as a UTC epoch timestamp
  const todayCutoffUtcMs = Date.UTC(year, month, day, CUTOFF_HOUR_EAT - 3, 0, 0, 0);
  const diffMs = todayCutoffUtcMs - nowMs;

  if (diffMs > 0) {
    const totalMinutes = Math.floor(diffMs / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const remaining =
      hours > 0 ? `${hours}h ${minutes}m` : `${Math.max(1, minutes)}m`;

    return {
      isSameDayOpen: true,
      label: `Same-day Addis Ababa delivery closes at 2:00 PM EAT (${remaining} left today)`,
    };
  }

  return {
    isSameDayOpen: false,
    label:
      "Today's 2:00 PM EAT same-day cut-off has passed — ordering now for tomorrow's delivery windows",
  };
}

export function CutoffBanner() {
  const [status, setStatus] = useState<CutoffStatus>(() =>
    computeCutoffStatus(Date.now())
  );

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setStatus(computeCutoffStatus(Date.now()));
    }, 30000);

    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <div
      role="status"
      className={`border-b px-4 py-2 text-center text-[11px] font-semibold tracking-wide ${
        status.isSameDayOpen
          ? 'border-[#1E3A2F]/20 bg-[#F1F3EE] text-[#1E3A2F]'
          : 'border-[#C85A32]/30 bg-orange-50 text-[#C85A32]'
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2">
        <span
          className={`h-2 w-2 rounded-full ${
            status.isSameDayOpen ? 'bg-[#1E3A2F]' : 'bg-[#C85A32]'
          }`}
          aria-hidden="true"
        />
        <span>{status.label}</span>
      </div>
    </div>
  );
}