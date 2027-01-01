'use client';
import { createContext, useContext, type ComponentProps } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { localPath, translate, type Locale } from './locale';

const Language = createContext<Locale>('vi');
export function LanguageProvider({ value, children }: { value: Locale; children: React.ReactNode }) {
  return <Language.Provider value={value}>{children}</Language.Provider>;
}
export function useLanguage() {
  const locale = useContext(Language);
  return { tr: (text: string) => translate(locale, text), local: (path: string) => localPath(path, locale) };
}

export default function StoreLink({ href, ...props }: ComponentProps<typeof Link>) {
  const { local } = useLanguage();
  return <Link {...props} href={typeof href === 'string' ? local(href) : href} />;
}

export function LanguageSwitch() {
  const locale = useContext(Language);
  const path = usePathname();
  const query = useSearchParams().toString();
  const other = locale === 'vi' ? 'en' : 'vi';
  if (path.startsWith('/admin')) return null;
  const target = localPath(path, other) + (query ? '?' + query : '');
  return <a href={target} hrefLang={other} lang={other}
    onClick={event => { event.currentTarget.hash = window.location.hash; }}
    className="inline-flex shrink-0 items-center rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-brand-dark hover:bg-brand-soft">
    {other === 'vi' ? 'Tiếng Việt' : 'English'}
  </a>;
}
