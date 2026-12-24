// usage: npm run create-admin -- admin@example.vn 'StrongPassw0rd!' "Full Name"
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User, Role } from '../models/index.js';
import { SYSTEM_ROLES } from '../domain/rbac.js';

const [email, password, fullName = 'Administrator'] = process.argv.slice(2);
if (!email || !password || password.length < 10) { console.error('usage: create-admin <email> <password(>=10 chars)> [full name]'); process.exit(1); }
await mongoose.connect(env.mongoUri);
for (const [name, permissions] of Object.entries(SYSTEM_ROLES)) await Role.updateOne({ name }, { $set: { permissions, isSystem: true } }, { upsert: true });
const admin = await Role.findOne({ name: 'admin' });
await User.updateOne({ email: email.toLowerCase() }, { $set: { fullName, passwordHash: await bcrypt.hash(password, 12), status: 'active', emailVerifiedAt: new Date() }, $addToSet: { roles: admin._id } }, { upsert: true });
console.log(`Admin ready: ${email}`);
await mongoose.disconnect();
