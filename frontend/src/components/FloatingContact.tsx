'use client';
import { useLanguage } from '@/i18n/client';
import { useEffect, useState } from 'react';
export function FloatingContact({ zaloUrl, fanpageUrl, phone }: { zaloUrl?: string; fanpageUrl?: string; phone?: string }) {
  const { tr } = useLanguage();
  const [top, setTop] = useState(false);
  useEffect(() => { const h = () => setTop(window.scrollY > 600); h(); window.addEventListener('scroll', h, { passive: true }); return () => window.removeEventListener('scroll', h); }, []);
  const c = 'card block px-4 py-2 text-sm font-semibold shadow hover:bg-brand-soft';
  return (
    <div className="fixed bottom-4 right-3 z-40 flex flex-col items-end gap-2">
      {top && <button aria-label={tr("Lên đầu trang")} onClick={() => window.scrollTo({ top: 0 })} className="card grid h-10 w-10 place-items-center shadow">↑</button>}
      {zaloUrl && <a className={c} href={zaloUrl} target="_blank" rel="noopener noreferrer">{tr("Tư vấn Zalo")}</a>}
      {fanpageUrl && <a className={c} href={fanpageUrl} target="_blank" rel="noopener noreferrer">Fanpage</a>}
      {phone && <a className={`${c} text-accent`} href={`tel:${phone.replace(/[^0-9+]/g, '')}`}>{phone}</a>}
    </div>
  );
}
