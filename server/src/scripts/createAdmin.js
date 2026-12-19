import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const [nameArg, emailArg, passwordArg] = process.argv.slice(2);

if (!nameArg || !emailArg || !passwordArg) {
  console.error(
    'Usage: npm run create-admin --workspace=server -- "<Name>" "<email>" "<password>"',
  );
  process.exit(1);
}

if (passwordArg.length < 6) {
  console.error('Password must be at least 6 characters.');
  process.exit(1);
}

await connectDB();

const email = emailArg.trim().toLowerCase();
const passwordHash = await bcrypt.hash(passwordArg, 10);

const user = await User.findOneAndUpdate(
  { email },
  {
    name: nameArg.trim(),
    email,
    passwordHash,
    role: 'admin',
  },
  { upsert: true, new: true, setDefaultsOnInsert: true },
);

console.log(`Admin account ready: ${user.email} (${user.role})`);
await mongoose.disconnect();
