'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, refreshToken, setToken, errMsg } from './client';

type User = { id: string; email: string; tier: string; permissions: string[] } | null;
type Auth = { user: User; ready: boolean; login: (e: string, p: string) => Promise<string | null>; register: (v: any) => Promise<string | null>; logout: () => Promise<void> };
const AuthCtx = createContext<Auth>(null as any);
export const useAuth = () => useContext(AuthCtx);

export type QuoteItem = { id: string; sku: string; name: string; slug: string; image?: string; qty: number };
type Quote = { items: QuoteItem[]; add: (i: Omit<QuoteItem, 'qty'>, qty?: number) => void; remove: (id: string) => void; setQty: (id: string, q: number) => void; clear: () => void };
const QuoteCtx = createContext<Quote>(null as any);
export const useQuote = () => useContext(QuoteCtx);

type Cart = { count: number; refresh: () => Promise<void> };
const CartCtx = createContext<Cart>(null as any);
export const useCart = () => useContext(CartCtx);

export function Providers({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User>(null);
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<QuoteItem[]>([]);
  const [count, setCount] = useState(0);

  const loadMe = useCallback(async () => { const r = await api('/auth/me'); setUser(r.ok ? r.data : null); }, []);
  const refreshCart = useCallback(async () => { const r = await api('/shop/cart'); setCount(r.ok ? (r.data.lines as any[]).reduce((s, l) => s + l.qty, 0) : 0); }, []);

  useEffect(() => { (async () => { if (document.cookie.split('; ').includes('li=1') && (await refreshToken())) await loadMe(); setReady(true); refreshCart(); })(); }, [loadMe, refreshCart]);
  useEffect(() => { try { setItems(JSON.parse(localStorage.getItem('quote-list') ?? '[]')); } catch { /* ignore corrupt storage */ } }, []);
  const persist = (next: QuoteItem[]) => { setItems(next); try { localStorage.setItem('quote-list', JSON.stringify(next)); } catch { /* storage may be blocked */ } };

  const auth = useMemo<Auth>(() => ({
    user, ready,
    login: async (email, password) => { const r = await api('/auth/login', { body: { email, password } }); if (!r.ok) return errMsg(r); setToken(r.data.accessToken); await loadMe(); refreshCart(); return null; },
    register: async (v) => { const r = await api('/auth/register', { body: v }); return r.ok ? null : errMsg(r); },
    logout: async () => { await api('/auth/logout', { method: 'POST', body: {} }); setToken(null); setUser(null); refreshCart(); },
  }), [user, ready, loadMe, refreshCart]);
  const quote = useMemo<Quote>(() => ({
    items,
    add: (i, qty = 1) => persist(items.some((x) => x.id === i.id) ? items.map((x) => (x.id === i.id ? { ...x, qty: Math.min(9999, x.qty + qty) } : x)) : [...items, { ...i, qty }]),
    remove: (id) => persist(items.filter((x) => x.id !== id)),
    setQty: (id, q) => persist(items.map((x) => (x.id === id ? { ...x, qty: Math.max(1, Math.min(9999, Math.floor(q || 1))) } : x))),
    clear: () => persist([]),
  }), [items]);
  return <AuthCtx.Provider value={auth}><QuoteCtx.Provider value={quote}><CartCtx.Provider value={{ count, refresh: refreshCart }}>{children}</CartCtx.Provider></QuoteCtx.Provider></AuthCtx.Provider>;
}
