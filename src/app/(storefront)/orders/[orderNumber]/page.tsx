import OrderTrackingPage from './OrderTrackingPage';

export const instant = false;

export default async function Page({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;
  return <OrderTrackingPage orderNumber={orderNumber} />;
}
