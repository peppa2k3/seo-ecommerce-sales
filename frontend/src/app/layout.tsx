import { LanguageProvider } from '@/i18n/client';
import { tr, language } from '@/lib/server';
import './globals.css';
import type { Metadata } from 'next';
import Script from 'next/script';
import { Be_Vietnam_Pro } from 'next/font/google';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { FloatingContact } from '@/components/FloatingContact';
import { JsonLd } from '@/components/JsonLd';
import { Providers } from '@/lib/providers';
import { sget, SITE } from '@/lib/server';

// Rendered per request; API reads are cached by the Next data cache (see revalidate in sget), so SSR stays cheap and always has the real config.
export const dynamic = 'force-dynamic';
const font = Be_Vietnam_Pro({ subsets: ['vietnamese', 'latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-sans', display: 'swap' });

export async function generateMetadata(): Promise<Metadata> {
  const c = (await sget<any>('/content/config', { revalidate: 300 })).data?.config;
  const name = c?.siteName ?? tr("Cửa hàng");
  return {
    metadataBase: new URL(SITE), title: { default: c?.defaultSeo?.title ?? name, template: `%s | ${name}` }, description: c?.defaultSeo?.description,
    verification: c?.gscVerification ? { google: c.gscVerification } : undefined, openGraph: { siteName: name, locale: language() === 'en' ? 'en_US' : 'vi_VN', type: 'website' },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [cfg, menu, cats, policies, footerMenu] = await Promise.all([
    sget<any>('/content/config', { revalidate: 300 }), sget<any[]>('/content/menu/header', { revalidate: 300 }), sget<any[]>('/catalog/categories', { revalidate: 300 }),
    sget<any[]>('/content/pages?group=policy', { revalidate: 300 }), sget<any[]>('/content/menu/footer', { revalidate: 300 }),
  ]);
  const config = cfg.data?.config ?? null; const ga = config?.ga4MeasurementId;
  return (
    <html lang={language()} className={font.variable}>
      <body className="font-sans">
        <JsonLd data={[cfg.data?.organizationJsonLd, { '@context': 'https://schema.org', '@type': 'WebSite', url: SITE, potentialAction: { '@type': 'SearchAction', target: `${SITE}/tim-kiem?q={search_term_string}`, 'query-input': 'required name=search_term_string' } }]} />
        <LanguageProvider value={language()}><Providers>
          <Header config={config} menu={menu.data ?? []} cats={cats.data ?? []} />
          <main id="main">{children}</main>
          <Footer config={config} policies={policies.data ?? []} menu={footerMenu.data ?? []} />
          <FloatingContact zaloUrl={config?.zaloUrl} fanpageUrl={config?.fanpageUrl} phone={config?.hotline} />
        </Providers></LanguageProvider>
        {ga && (<><Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" /><Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga}');`}</Script></>)}
      </body>
    </html>
  );
}
