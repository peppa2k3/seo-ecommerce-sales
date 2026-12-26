import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Resolve against backend/ even when scripts run from the workspace root.
const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (process.env.NODE_ENV !== 'test' && existsSync(envFile)) process.loadEnvFile(envFile);

const req = (k) => { const v = process.env[k]; if (!v) throw new Error(`Missing env ${k}`); return v; };
const secret = (k) => { const v = req(k); if (v.length < 32) throw new Error(`${k} must be >= 32 chars`); return v; };
const isStaging = process.env.APP_STAGING_MODE === 'true';
if (process.env.APP_STAGING_MODE && !['true','false'].includes(process.env.APP_STAGING_MODE)) throw new Error('Invalid APP_STAGING_MODE');
if (isStaging && (process.env.NODE_ENV !== 'production' || process.env.SITE_URL !== 'https://ecommerce.techreview.io.vn' || process.env.SMTP_HOST || process.env.ANTHROPIC_API_KEY)) throw new Error('Invalid isolated staging environment');
export const env = Object.freeze({
  isStaging,
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT ?? 4000),
  mongoUri: req('MONGODB_URI'),
  siteUrl: req('SITE_URL'),
  corsOrigins: (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  accessSecret: secret('JWT_ACCESS_SECRET'),
  refreshSecret: secret('JWT_REFRESH_SECRET'),
  accessTtlMin: Number(process.env.ACCESS_TTL_MIN ?? 15),
  refreshTtlDays: Number(process.env.REFRESH_TTL_DAYS ?? 30),
  reservationTtlMin: Number(process.env.RESERVATION_TTL_MIN ?? 30),
  uploadDir: process.env.UPLOAD_DIR ?? './uploads',
  mediaBaseUrl: process.env.MEDIA_BASE_URL ?? '/media',
  smtp: process.env.SMTP_HOST ? { host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT ?? 587), secure: process.env.SMTP_SECURE === 'true', user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : null,
  mailFrom: process.env.MAIL_FROM ?? '',
  staffEmail: process.env.NOTIFY_STAFF_EMAIL ?? '',
  ai: process.env.ANTHROPIC_API_KEY ? { key: process.env.ANTHROPIC_API_KEY, model: process.env.AI_MODEL ?? 'claude-sonnet-5-5' } : null,
});
