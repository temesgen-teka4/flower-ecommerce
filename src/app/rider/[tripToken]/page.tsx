import RiderPage from './RiderPage';

export const instant = false;

export default async function Page({
  params,
}: {
  params: Promise<{ tripToken: string }>;
}) {
  const { tripToken } = await params;
  return <RiderPage tripToken={tripToken} />;
}
