import { notFound } from 'next/navigation';
import SalesDetail from '@/components/admin/SalesDetail';

export default function Detail({ params }: { params: { resource: string; id: string } }) {
  if (!['orders', 'quotes'].includes(params.resource) || !/^[a-f\d]{24}$/i.test(params.id)) notFound();
  return <SalesDetail key={params.resource + params.id} id={params.id} quote={params.resource === 'quotes'} />;
}
