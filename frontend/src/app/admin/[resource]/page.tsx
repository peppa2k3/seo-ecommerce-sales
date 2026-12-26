'use client';
import { use } from 'react';
import { notFound } from 'next/navigation';
import { MediaPage, ResourcePage, SeoPage, SingletonPage } from '@/components/admin/Admin';
import { RESOURCES } from '@/lib/admin-config';

export default function AdminResource({ params: promise }: { params: Promise<{ resource: string }> }) {
  const params = use(promise);
  const res = RESOURCES.find((r) => r.key === params.resource);
  if (!res) return notFound();
  if (res.kind === 'media') return <MediaPage />;
  if (res.kind === 'seo') return <SeoPage />;
  if (res.kind === 'singleton') return <SingletonPage res={res} />;
  return <ResourcePage res={res} />;
}
