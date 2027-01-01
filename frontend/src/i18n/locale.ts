import english from './en.json';

export type Locale = 'vi' | 'en';
export function translate(locale: Locale, text: string) {
  return locale === 'en' && Object.hasOwn(english, text) ? english[text as keyof typeof english] : text;
}

export function localPath(path: string, locale: Locale) {
  if (!path || !/^\/(?!\/)/.test(path) || /^\/(admin|api|media|_next)(\/|[?#]|$)/.test(path)) return path;
  const plain = path.replace(/^\/en(?=\/|[?#]|$)/, '') || '/';
  const vi = plain.startsWith('/') ? plain : '/' + plain;
  return locale === 'en' ? '/en' + vi.replace(/^\/(?=[?#]|$)/, '') : vi;
}
