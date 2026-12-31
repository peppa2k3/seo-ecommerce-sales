'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

export function NavDisclosure({ label, children, className = '', panelClass = '' }: { label: ReactNode; children: ReactNode; className?: string; panelClass?: string }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const path = usePathname();
  useEffect(() => { if (ref.current) ref.current.open = false; }, [path]);
  useEffect(() => {
    function dismiss(e: PointerEvent) { if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false; }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);
  return <details ref={ref} className={'nav-disclosure ' + className}
    onKeyDown={e => { if (e.key === 'Escape' && ref.current?.open) { ref.current.open = false; ref.current.querySelector('summary')?.focus(); } }}
    onClick={e => { if (e.target instanceof Element && e.target.closest('a') && ref.current) ref.current.open = false; }}>
    <summary>{label}<span aria-hidden="true" className="ml-1">⌄</span></summary>
    <div className={'nav-panel ' + panelClass}>{children}</div>
  </details>;
}
