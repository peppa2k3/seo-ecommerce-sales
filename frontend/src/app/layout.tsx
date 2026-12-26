import './globals.css';
import type { Metadata } from 'next';
import Script from 'next/script';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { FloatingContact } from '@/components/FloatingContact';
import { JsonLd } from '@/components/JsonLd';
import { Providers } from '@/lib/providers';
import { sget, SITE } from '@/lib/server';

// Rendered per request; API reads are cached by the Next data cache (see revalidate in sget), so SSR stays cheap and always has the real config.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const c = (await sget<any>('/content/config', { revalidate: 300 })).data?.config;
  const name = c?.siteName ?? 'Cửa hàng';
  return {
    robots: process.env.NEXT_PUBLIC_APP_STAGING === 'true' ? {index:false,follow:false} : undefined,
    metadataBase: new URL(SITE), title: { default: c?.defaultSeo?.title ?? name, template: `%s | ${name}` }, description: c?.defaultSeo?.description,
    verification: c?.gscVerification ? { google: c.gscVerification } : undefined, openGraph: { siteName: name, locale: 'vi_VN', type: 'website' },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [cfg, menu, cats, policies, footerMenu] = await Promise.all([
    sget<any>('/content/config', { revalidate: 300 }), sget<any[]>('/content/menu/header', { revalidate: 300 }), sget<any[]>('/catalog/categories', { revalidate: 300 }),
    sget<any[]>('/content/pages?group=policy', { revalidate: 300 }), sget<any[]>('/content/menu/footer', { revalidate: 300 }),
  ]);
  const config = cfg.data?.config ?? null; const ga = process.env.NEXT_PUBLIC_APP_STAGING === 'true' ? undefined : config?.ga4MeasurementId;
  return (
    <html lang="vi" className="font-sans">
      <body className="font-sans">
        {process.env.NEXT_PUBLIC_APP_STAGING === 'true' && <aside role="status" className="bg-amber-300 p-2 text-center font-bold">STAGING — Chỉ kiểm thử. Không đặt hàng hoặc gửi thông tin khách hàng.</aside>}
        <JsonLd data={[cfg.data?.organizationJsonLd, { '@context': 'https://schema.org', '@type': 'WebSite', url: SITE, potentialAction: { '@type': 'SearchAction', target: `${SITE}/tim-kiem?q={search_term_string}`, 'query-input': 'required name=search_term_string' } }]} />
        <Providers>
          <Header config={config} menu={menu.data ?? []} cats={cats.data ?? []} />
          <main id="main">{children}</main>
          <Footer config={config} policies={policies.data ?? []} menu={footerMenu.data ?? []} />
          <FloatingContact zaloUrl={config?.zaloUrl} fanpageUrl={config?.fanpageUrl} phone={config?.hotline} />
        </Providers>
        {ga && (<><Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" /><Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga}');`}</Script></>)}
      </body>
    </html>
  );
}
