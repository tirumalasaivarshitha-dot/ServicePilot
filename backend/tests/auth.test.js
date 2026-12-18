import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../app.js';
import User from '../models/User.js';
import AuditLog from '../models/AuditLog.js';
import TechnicianInvitation from '../models/TechnicianInvitation.js';
import { changePassword, updateMe } from '../controllers/authController.js';
import { hashTechnicianInvitationCode } from '../services/technicianInvitationService.js';
import { ensureInitialAdminAccount } from '../services/adminInitializationService.js';

const jwtSecret = 'servicepilot-auth-regression-test-secret';

function makeUser(overrides = {}) {
  return {
    _id: '507f1f77bcf86cd799439011',
    name: 'Test User',
    email: 'user@example.com',
    role: 'Employee',
    department: 'Engineering',
    specializations: [],
    status: 'Approved',
    active: true,
    ...overrides,
  };
}

describe('authentication email normalization', () => {
  beforeEach(() => {
    vi.stubEnv('JWT_SECRET', jwtSecret);
    vi.spyOn(AuditLog, 'create').mockResolvedValue({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('registers an employee with a trimmed, lowercase email', async () => {
    const createdUser = makeUser({ status: 'Pending', active: false });
    const findOne = vi.spyOn(User, 'findOne').mockResolvedValue(null);
    const create = vi.spyOn(User, 'create').mockResolvedValue(createdUser);

    const response = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test User',
        email: '  User@Example.COM  ',
        password: 'password123',
        department: 'Engineering',
      });

    expect(response.status).toBe(201);
    expect(findOne).toHaveBeenCalledWith({ email: 'user@example.com' });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      email: 'user@example.com',
      role: 'Employee',
      status: 'Pending',
      active: false,
    }));
    expect(response.body.success).toBe(true);
    expect(response.body.data.user.email).toBe('user@example.com');
    expect(response.body.data.user.status).toBe('Pending');
    expect(response.body.data.approvalRequired).toBe(true);
    expect(response.body.data).not.toHaveProperty('token');
  });

  it('logs in with a trimmed, lowercase email', async () => {
    const user = makeUser({ comparePassword: vi.fn().mockResolvedValue(true) });
    const select = vi.fn().mockResolvedValue(user);
    const findOne = vi.spyOn(User, 'findOne').mockReturnValue({ select });

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: '  User@Example.COM  ', password: 'password123' });

    expect(response.status).toBe(200);
    expect(findOne).toHaveBeenCalledWith({ email: 'user@example.com' });
    expect(select).toHaveBeenCalledWith('+password');
    expect(response.body.success).toBe(true);
    expect(response.body.data.user.email).toBe('user@example.com');
  });

  it('rejects employee registration attempts that request another role', async () => {
    const createUser = vi.spyOn(User, 'create');
    const response = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test User',
        email: 'user@example.com',
        password: 'password123',
        role: 'Technician',
      });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('INVITATION_REQUIRED');
    expect(createUser).not.toHaveBeenCalled();
  });

  it('requires the selected login role to match the stored account role', async () => {
    const user = makeUser({ comparePassword: vi.fn().mockResolvedValue(true) });
    vi.spyOn(User, 'findOne').mockReturnValue({ select: vi.fn().mockResolvedValue(user) });

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'password123', role: 'Technician' });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ROLE_MISMATCH');
  });

  it('blocks pending accounts from logging in', async () => {
    const user = makeUser({ status: 'Pending', active: false, comparePassword: vi.fn().mockResolvedValue(true) });
    vi.spyOn(User, 'findOne').mockReturnValue({ select: vi.fn().mockResolvedValue(user) });

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'password123', role: 'Employee' });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('ACCOUNT_PENDING');
  });

  it('blocks a pending account from accessing authenticated routes', async () => {
    const user = makeUser({ status: 'Pending', active: false });
    vi.spyOn(User, 'findById').mockReturnValue({ select: vi.fn().mockResolvedValue(user) });
    const token = jwt.sign({ sub: user._id, role: 'Employee' }, jwtSecret);

    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('approves a pending account and activates it through the admin-only route', async () => {
    const admin = makeUser({ role: 'Admin' });
    const employee = makeUser({ status: 'Pending', active: false, save: vi.fn().mockResolvedValue(undefined) });
    vi.spyOn(User, 'findById')
      .mockReturnValueOnce({ select: vi.fn().mockResolvedValue(admin) })
      .mockResolvedValueOnce(employee);
    const token = jwt.sign({ sub: admin._id, role: 'Admin' }, jwtSecret);

    const response = await request(app)
      .patch(`/api/users/${employee._id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Approved' });

    expect(response.status).toBe(200);
    expect(employee.status).toBe('Approved');
    expect(employee.active).toBe(true);
    expect(employee.save).toHaveBeenCalledOnce();
  });

  it('uses the database role instead of a role claimed in the token', async () => {
    const employee = makeUser();
    vi.spyOn(User, 'findById').mockReturnValue({ select: vi.fn().mockResolvedValue(employee) });
    const createInvitation = vi.spyOn(TechnicianInvitation, 'create');
    const token = jwt.sign({ sub: employee._id, role: 'Admin' }, jwtSecret);

    const response = await request(app)
      .post('/api/users/technician-invitations')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'tech@example.com', specialization: 'Network' });

    expect(response.status).toBe(403);
    expect(createInvitation).not.toHaveBeenCalled();
  });

  it('creates an admin-issued invitation bound to an email and stores only its hash', async () => {
    const admin = makeUser({ role: 'Admin' });
    vi.spyOn(User, 'findById').mockReturnValue({ select: vi.fn().mockResolvedValue(admin) });
    vi.spyOn(User, 'findOne').mockResolvedValue(null);
    const createInvitation = vi.spyOn(TechnicianInvitation, 'create').mockImplementation(async (values) => values);
    const token = jwt.sign({ sub: admin._id, role: 'Admin' }, jwtSecret);

    const response = await request(app)
      .post('/api/users/technician-invitations')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: '  Tech@Example.COM  ', specialization: 'Network' });

    expect(response.status).toBe(201);
    expect(response.body.data.email).toBe('tech@example.com');
    expect(response.body.data.invitationCode).toMatch(/^[a-f0-9]{64}$/);
    expect(createInvitation).toHaveBeenCalledWith(expect.objectContaining({
      email: 'tech@example.com',
      tokenHash: hashTechnicianInvitationCode(response.body.data.invitationCode),
      specialization: 'Network',
      createdBy: admin._id,
    }));
    expect(createInvitation.mock.calls[0][0]).not.toHaveProperty('invitationCode');
  });

  it('prevents employees from issuing technician invitations', async () => {
    const employee = makeUser();
    vi.spyOn(User, 'findById').mockReturnValue({ select: vi.fn().mockResolvedValue(employee) });
    const createInvitation = vi.spyOn(TechnicianInvitation, 'create');
    const token = jwt.sign({ sub: employee._id, role: 'Employee' }, jwtSecret);

    const response = await request(app)
      .post('/api/users/technician-invitations')
      .set('Authorization', `Bearer ${token}`)
      .send({ email: 'tech@example.com', specialization: 'Network' });

    expect(response.status).toBe(403);
    expect(createInvitation).not.toHaveBeenCalled();
  });

  it('allows technician registration once with a matching invitation', async () => {
    const invitationCode = 'a'.repeat(64);
    const createdUser = makeUser({ role: 'Technician', specializations: ['Network'], status: 'Pending', active: false });
    vi.spyOn(User, 'findOne').mockResolvedValue(null);
    const consumeInvitation = vi.spyOn(TechnicianInvitation, 'findOneAndUpdate').mockResolvedValue({ _id: 'invitation-id' });
    const createUser = vi.spyOn(User, 'create').mockResolvedValue(createdUser);

    const response = await request(app)
      .post('/api/auth/register/technician')
      .send({
        name: 'Test Technician',
        email: ' Tech@Example.COM ',
        password: 'password123',
        department: 'Engineering',
        specialization: 'Network',
        invitationCode,
      });

    expect(response.status).toBe(201);
    expect(response.body.data.user.role).toBe('Technician');
    expect(response.body.data.user.status).toBe('Pending');
    expect(response.body.data).not.toHaveProperty('token');
    expect(consumeInvitation).toHaveBeenCalledWith(expect.objectContaining({
      email: 'tech@example.com',
      specialization: 'Network',
      tokenHash: hashTechnicianInvitationCode(invitationCode),
      usedAt: null,
      expiresAt: { $gt: expect.any(Date) },
    }), { $set: { usedAt: expect.any(Date) } }, { new: true });
    expect(createUser).toHaveBeenCalledWith(expect.objectContaining({
      email: 'tech@example.com',
      role: 'Technician',
      specializations: ['Network'],
      status: 'Pending',
      active: false,
    }));
  });

  it('initializes the development administrator idempotently without overwriting it', async () => {
    const existing = makeUser({ role: 'Admin' });
    const findOne = vi.spyOn(User, 'findOne').mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
    const create = vi.spyOn(User, 'create').mockResolvedValue(existing);

    const first = await ensureInitialAdminAccount(' Admin@Example.COM ', 'secure-test-password');
    const second = await ensureInitialAdminAccount('admin@example.com', 'different-password');

    expect(first).toEqual({ created: true, email: 'admin@example.com' });
    expect(second).toEqual({ created: false, email: 'admin@example.com' });
    expect(findOne).toHaveBeenCalledTimes(2);
    expect(create).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      email: 'admin@example.com',
      role: 'Admin',
      status: 'Approved',
      active: true,
    }));
  });

  it('rejects technician registration without an invitation', async () => {
    const findAndConsumeInvitation = vi.spyOn(TechnicianInvitation, 'findOneAndUpdate');
    const createUser = vi.spyOn(User, 'create');
    const response = await request(app)
      .post('/api/auth/register/technician')
      .send({
        name: 'Test Technician',
        email: 'tech@example.com',
        password: 'password123',
        specialization: 'Network',
      });

    expect(response.status).toBe(400);
    expect(findAndConsumeInvitation).not.toHaveBeenCalled();
    expect(createUser).not.toHaveBeenCalled();
  });

  it('creates a technician with a trimmed, lowercase email', async () => {
    const admin = makeUser({ role: 'Admin' });
    const createdUser = makeUser({ role: 'Technician' });
    vi.spyOn(User, 'findById').mockReturnValue({
      select: vi.fn().mockResolvedValue(admin),
    });
    const findOne = vi.spyOn(User, 'findOne').mockResolvedValue(null);
    const create = vi.spyOn(User, 'create').mockResolvedValue(createdUser);
    const token = jwt.sign({ sub: admin._id, role: 'Admin' }, jwtSecret);

    const response = await request(app)
      .post('/api/users/technicians')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Test Technician',
        email: '  Tech@Example.COM  ',
        password: 'password123',
        specializations: ['Network'],
      });

    expect(response.status).toBe(201);
    expect(findOne).toHaveBeenCalledWith({ email: 'tech@example.com' });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ email: 'tech@example.com' }));
  });

  it('updates profile fields without returning password data', async () => {
    const user = makeUser({
      password: 'stored-hash',
      save: vi.fn().mockResolvedValue(undefined),
    });
    const response = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    await updateMe(
      { body: { name: 'Updated User', department: 'Support', role: 'Admin' }, user },
      response,
      vi.fn(),
    );

    expect(user.name).toBe('Updated User');
    expect(user.role).toBe('Employee');
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json.mock.calls[0][0].data).not.toHaveProperty('password');
  });

  it('checks the current password and saves the replacement password', async () => {
    const user = makeUser({
      password: 'old-hash',
      comparePassword: vi.fn().mockResolvedValue(true),
      save: vi.fn().mockResolvedValue(undefined),
    });
    vi.spyOn(User, 'findById').mockReturnValue({ select: vi.fn().mockResolvedValue(user) });
    const response = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    };

    await changePassword(
      { body: { currentPassword: 'current', newPassword: 'new-password' }, user },
      response,
      vi.fn(),
    );

    expect(user.comparePassword).toHaveBeenCalledWith('current');
    expect(user.password).toBe('new-password');
    expect(user.save).toHaveBeenCalledOnce();
    expect(response.status).toHaveBeenCalledWith(200);
  });
});
