import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { ensureInitialAdminAccount } from '../services/adminInitializationService.js';

async function initializeAdmin() {
  const email = process.env.INITIAL_ADMIN_EMAIL || '';
  const password = process.env.INITIAL_ADMIN_PASSWORD || '';

  if (!email || !password) {
    throw new Error('Set INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD before initializing an admin.');
  }
  if (password.length < 8) {
    throw new Error('Initial admin password must be at least 8 characters.');
  }

  const result = await ensureInitialAdminAccount(email, password);
  console.log(result.created
    ? `Administrator ${result.email} created.`
    : `Administrator ${result.email} already exists; no changes made.`);
}

try {
  await connectDatabase();
  await initializeAdmin();
  await disconnectDatabase();
} catch (error) {
  console.error(`Admin initialization failed: ${error.message}`);
  await mongoose.disconnect();
  process.exitCode = 1;
}
