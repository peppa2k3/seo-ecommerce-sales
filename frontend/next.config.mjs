import path from 'node:path';
import { fileURLToPath } from 'node:url';
const staging = process.env.NEXT_PUBLIC_APP_STAGING === 'true';
const API = process.env.API_INTERNAL_URL || 'http://localhost:4000';

/** @type {import('next').NextConfig} */
export default {
  output: 'standalone',
  outputFileTracingRoot: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  poweredByHeader: false,
  reactStrictMode: true,
  // Same-origin proxy => refresh cookie (SameSite=Strict) works and CORS is not needed. Nginx does the same in production.
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: `${API}/api/v1/:path*` },
      { source: '/sitemap.xml', destination: `${API}/sitemap.xml` },
      { source: '/sitemaps/:path*', destination: `${API}/sitemaps/:path*` },
      { source: '/robots.txt', destination: `${API}/robots.txt` },
      { source: '/feeds/:path*', destination: `${API}/feeds/:path*` },
      { source: '/media/:path*', destination: `${API}/media/:path*` },
    ];
  },
  async headers() {
    return [{ source: '/:path*', headers: [
      ...(staging ? [{ key:'X-Robots-Tag',value:'noindex, nofollow' }] : []),
      { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    ] }];
  },
};
