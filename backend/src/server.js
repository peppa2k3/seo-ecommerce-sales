import mongoose from 'mongoose';
import pino from 'pino';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { getNotifier } from './modules/auth/notifier.js';
import { expireStaleReservations } from './modules/sales/order.service.js';

const logger = pino({ level: env.isProd ? 'info' : 'debug' });
await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 5000, maxPoolSize: 10 });
await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes())); // dev-friendly; use migrations in prod (see ARCHITECTURE)
const app = createApp({ logger, notifier: getNotifier() });
const server = app.listen(env.port, () => logger.info(`API listening on :${env.port}`));
const timer = setInterval(() => expireStaleReservations().catch((e) => logger.error(e)), 60_000);
const stop = async () => { clearInterval(timer); server.close(); await mongoose.disconnect(); process.exit(0); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
