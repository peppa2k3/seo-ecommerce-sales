'use client';
declare global { interface Window { gtag?: (...a: any[]) => void; dataLayer?: any[] } }
/** GA4 ecommerce/lead events. No-op when GA is not configured in Admin > Config. */
export function track(event: 'view_item' | 'add_to_cart' | 'begin_checkout' | 'purchase' | 'generate_lead' | 'search', params: Record<string, any> = {}) {
  if (typeof window !== 'undefined' && window.gtag) window.gtag('event', event, params);
}
export const item = (p: { sku: string; name: string; price?: number | null; qty?: number }) => ({ item_id: p.sku, item_name: p.name, price: p.price ?? undefined, quantity: p.qty ?? 1 });
