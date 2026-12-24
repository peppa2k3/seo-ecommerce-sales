const x = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const abs = (base, u) => (/^https?:\/\//.test(u) ? u : `${base.replace(/\/$/, '')}${u.startsWith('/') ? '' : '/'}${u}`);

/**
 * Google Merchant item rules (strict, nothing invented):
 *  - only published products with a REAL public price (mode=public) - account/quote prices are never exposed
 *  - needs >=1 image, a description, and a determinable availability (untracked stock => skipped)
 *  - identifier: gtin if present, else mpn+brand, else identifier_exists=no
 */
export function buildMerchantItems(products, { baseUrl, stockOf }) {
  const items = [], skipped = [];
  for (const p of products) {
    const why = [];
    if (p.pricing?.mode !== 'public' || !Number.isInteger(p.pricing.publicPrice)) why.push('NO_PUBLIC_PRICE');
    if (!p.images?.length) why.push('NO_IMAGE');
    if (!(p.description || p.shortDescription)) why.push('NO_DESCRIPTION');
    const st = p.trackStock ? stockOf(p) : 'contact';
    if (st === 'contact') why.push('AVAILABILITY_UNKNOWN');
    if (why.length) { skipped.push({ sku: p.sku, reasons: why }); continue; }
    items.push({
      id: p.sku, title: p.name.slice(0, 150), description: (p.description || p.shortDescription).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 5000),
      link: abs(baseUrl, `/san-pham/${p.slug}`), image: abs(baseUrl, p.images[0].url), availability: st === 'out_of_stock' ? 'out_of_stock' : 'in_stock',
      price: `${p.pricing.publicPrice} VND`, brand: p.brandName, gtin: p.gtin, mpn: p.partNumbers?.[0],
    });
  }
  return { items, skipped };
}
export function renderMerchantFeed(items, { title, link }) {
  const it = items.map((i) => `<item><g:id>${x(i.id)}</g:id><title>${x(i.title)}</title><description>${x(i.description)}</description><link>${x(i.link)}</link><g:image_link>${x(i.image)}</g:image_link><g:availability>${i.availability}</g:availability><g:price>${x(i.price)}</g:price><g:condition>new</g:condition>${i.brand ? `<g:brand>${x(i.brand)}</g:brand>` : ''}${i.gtin ? `<g:gtin>${x(i.gtin)}</g:gtin>` : i.mpn && i.brand ? `<g:mpn>${x(i.mpn)}</g:mpn>` : '<g:identifier_exists>no</g:identifier_exists>'}</item>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>${x(title)}</title><link>${x(link)}</link><description>${x(title)}</description>${it}</channel></rss>`;
}
