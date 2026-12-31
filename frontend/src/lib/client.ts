'use client';
let token: string | null = null;
let refreshing: Promise<string | null> | null = null;
export const getToken = () => token;
export const setToken = (t: string | null) => { token = t; };

export async function refreshToken(): Promise<string | null> {
  refreshing ??= fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'include' })
    .then(async (r) => (r.ok ? ((await r.json()).data.accessToken as string) : null)).catch(() => null).finally(() => { refreshing = null; });
  token = await refreshing;
  return token;
}
export type ApiResult<T = any> = { ok: boolean; status: number; data: T; meta?: any; error?: { code: string; message: string; details?: any } };

export async function api<T = any>(path: string, init: { method?: string; body?: unknown; form?: FormData } = {}): Promise<ApiResult<T>> {
  const call = async () => {
    const headers: Record<string, string> = {};
    if (!init.form) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    return fetch(`/api/v1${path}`, { method: init.method ?? (init.body || init.form ? 'POST' : 'GET'), credentials: 'include', headers, body: init.form ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined) });
  };
  try {
  let r = await call();
  if (r.status === 401 && token) { await refreshToken(); r = await call(); } // expired access token -> one silent retry
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data: j.data, meta: j.meta, error: j.error };
  } catch { return { ok: false, status: 0, data: undefined as T, error: { code: "NETWORK", message: "Mất kết nối. Kiểm tra lại kết quả trước khi thử lại." } }; }
}
export const errMsg = (r: ApiResult) => (r.error ? `${r.error.message}${r.error.code ? ` (${r.error.code})` : ''}` : `Lỗi ${r.status}`);
