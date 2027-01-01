import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  const en = /^\/en(\/|$)/.test(url.pathname);
  const headers = new Headers(request.headers);
  headers.set('x-store-language', en ? 'en' : 'vi');
  if (en) {
    const path = url.pathname.slice(3) || '/';
    if (/^\/(admin|api|media|_next|en)(\/|$)/.test(path) || path.startsWith('//')) {
      return new NextResponse(null, { status: 404 });
    }
    url.pathname = path;
    return NextResponse.rewrite(url, { request: { headers } });
  }
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ['/((?!api/|media/|_next/|favicon.ico|sitemap.xml|robots.txt).*)'] };
