import { notFound } from 'next/navigation';
import SalesDetail from '@/components/admin/SalesDetail';

export default async function Detail({ params: promise }: { params: Promise<{ resource: string; id: string }> }) {
  const params = await promise;
  if (!['orders', 'quotes'].includes(params.resource) || !/^[a-f\d]{24}$/i.test(params.id)) notFound();
  return <SalesDetail key={params.resource + params.id} id={params.id} quote={params.resource === 'quotes'} />;
}
