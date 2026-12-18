import User from '../models/User.js';

export async function ensureInitialAdminAccount(email, password) {
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || password.length < 8) {
    throw new Error('A valid initial admin email and password of at least 8 characters are required.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    if (existing.role !== 'Admin') {
      throw new Error('The configured initial admin email belongs to a non-admin account; no changes were made.');
    }
    return { created: false, email: normalizedEmail };
  }

  await User.create({
    name: 'ServicePilot Administrator',
    email: normalizedEmail,
    password,
    department: 'IT Operations',
    role: 'Admin',
    status: 'Approved',
    active: true,
  });
  return { created: true, email: normalizedEmail };
}
