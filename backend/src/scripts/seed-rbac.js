import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Role } from '../models/index.js';
import { SYSTEM_ROLES } from '../domain/rbac.js';
await mongoose.connect(env.mongoUri);
for (const [name, permissions] of Object.entries(SYSTEM_ROLES)) await Role.updateOne({ name }, { $set: { permissions, isSystem: true } }, { upsert: true });
console.log('System roles seeded:', Object.keys(SYSTEM_ROLES).join(', '));
await mongoose.disconnect();
