import { PartnerView } from '@/components/partner/partner-view';

export const dynamic = 'force-dynamic';

export default async function PartnerTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <PartnerView token={token} />;
}
