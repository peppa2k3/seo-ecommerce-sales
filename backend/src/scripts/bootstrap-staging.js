import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User, Role } from '../models/index.js';
import { SYSTEM_ROLES } from '../domain/rbac.js';
async function bootstrap() {
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD;
  if (!env.isStaging || !email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !password || Buffer.byteLength(password) < 32 || Buffer.byteLength(password)>72) throw new Error('Invalid staging initialization');
  await mongoose.connect(env.mongoUri,{serverSelectionTimeoutMS:10000,maxPoolSize:5});
  await Promise.all([Role.init(),User.init()]);
  for (const [name,permissions] of Object.entries(SYSTEM_ROLES)) {
    await Role.updateOne({name},{$setOnInsert:{permissions,isSystem:true}},{upsert:true});
    const role=await Role.findOne({name});
    if (!role?.isSystem || JSON.stringify(role.permissions)!==JSON.stringify(permissions)) throw new Error('Unexpected role');
  }
  const admin=await Role.findOne({name:'admin'});
  const existing=await User.findOne({email}).select('+passwordHash');
  if (existing) {
    if (existing.status!=='active' || !existing.roles.some(r=>r.equals(admin._id))) throw new Error('Owner conflict');
  } else {
    if (await User.exists({roles:admin._id})) throw new Error('Unexpected pre-existing administrator');
    await User.create({email,passwordHash:await bcrypt.hash(password,12),fullName:'Staging Administrator',roles:[admin._id],status:'active',emailVerifiedAt:new Date()});
  }
}
try { await bootstrap(); console.log('Staging bootstrap ready.'); }
catch { console.error('Staging bootstrap refused. Check isolated database and owner configuration.'); process.exitCode=1; }
finally { await mongoose.disconnect(); }
