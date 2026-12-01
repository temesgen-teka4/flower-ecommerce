export function formatMoney(
  amountCents: number,
  currency = 'ETB',
  locale = 'en-US'
): string {
  const majorAmount = amountCents / 100;
  const formattedNumber = new Intl.NumberFormat(locale, {
    minimumFractionDigits: majorAmount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(majorAmount);

  return `${formattedNumber} ${currency}`;
}