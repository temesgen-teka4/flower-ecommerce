'use client';

interface GifiCardPreviewProps {
  recipientName?: string;
  senderName?: string;
  giftMessage: string;
  isAnonymous: boolean;
  maxChars?: number;
}

export function GifiCardPreview({
  recipientName,
  senderName,
  giftMessage,
  isAnonymous,
  maxChars = 200,
}: GifiCardPreviewProps) {
  const trimmed = giftMessage.trim();
  const remaining = Math.max(0, maxChars - giftMessage.length);

  return (
    <div className="rounded-2xl border border-[#E7E5E4] bg-[#FAF8F5] p-5">
      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
        <span>Enclosure Card Preview</span>
        <span className="tabular-nums">{remaining} chars left</span>
      </div>

      <div className="mt-3 rounded-xl border border-[#1E3A2F]/25 bg-white px-5 py-6 text-center shadow-2xs">
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#1E3A2F]">
          Petals &amp; Stem
        </p>

        {recipientName?.trim() && (
          <p className="mt-2 text-xs text-[#57534E]">
            For{' '}
            <span className="font-semibold text-[#1C1917]">
              {recipientName.trim()}
            </span>
          </p>
        )}

        <blockquote className="mx-auto my-4 max-w-sm font-serif-editorial text-xl italic leading-relaxed text-[#1C1917]">
          {trimmed
            ? `“${trimmed}”`
            : '“Your personal gift note will appear here on a textured card.”'}
        </blockquote>

        <p className="text-xs font-medium text-[#1C1917]">
          {isAnonymous
            ? 'With warm wishes'
            : senderName?.trim()
              ? `With love, ${senderName.trim()}`
              : 'With love'}
        </p>
      </div>
    </div>
  );
}