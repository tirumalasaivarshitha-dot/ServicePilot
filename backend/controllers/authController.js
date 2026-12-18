import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import TechnicianInvitation from '../models/TechnicianInvitation.js';
import AppError from '../utils/AppError.js';
import { hashTechnicianInvitationCode } from '../services/technicianInvitationService.js';
import { recordAudit } from '../services/auditService.js';

const technicianSpecializations = [
  'Network',
  'Hardware',
  'Software',
  'Security',
  'Cloud Infrastructure',
  'Access Management',
  'Email and Communication',
  'Other',
];

function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' },
  );
}

function serializeAuth(user) {
  return {
    token: signToken(user),
    user: serializeUser(user),
  };
}

function serializeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    status: user.status || (user.active ? 'Approved' : 'Deactivated'),
    department: user.department,
    specializations: user.specializations,
    active: user.active,
    createdAt: user.createdAt,
  };
}

export async function register(req, res, next) {
  try {
    const { name, email, password, department } = req.body;
    if (req.body.role && req.body.role !== 'Employee') {
      throw new AppError('Technician accounts require an administrator invitation', 403, 'INVITATION_REQUIRED');
    }
    if (!name || !email || !password) {
      throw new AppError('Name, email and password are required', 400, 'VALIDATION_ERROR');
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password,
      department,
      role: 'Employee',
      status: 'Pending',
      active: false,
    });
    await recordAudit({
      actorRole: 'Public',
      action: 'account_registered',
      resourceType: 'User',
      resourceId: user._id,
      details: 'Employee registration submitted for approval',
      newStatus: 'Pending',
    });

    res.status(201).json({
      success: true,
      data: { user: serializeUser(user), approvalRequired: true },
    });
  } catch (error) {
    next(error);
  }
}

export async function registerTechnician(req, res, next) {
  try {
    const {
      name, email, password, department, specialization, invitationCode,
    } = req.body;
    if (
      typeof name !== 'string'
      || name.trim().length < 2
      || name.trim().length > 100
      || typeof email !== 'string'
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      || typeof password !== 'string'
      || password.length < 8
      || (department !== undefined && (typeof department !== 'string' || department.length > 100))
      || !technicianSpecializations.includes(specialization)
      || typeof invitationCode !== 'string'
      || invitationCode.length !== 64
    ) {
      throw new AppError('Provide valid technician registration details and an invitation code', 400, 'VALIDATION_ERROR');
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (await User.findOne({ email: normalizedEmail })) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const invitation = await TechnicianInvitation.findOneAndUpdate(
      {
        email: normalizedEmail,
        specialization,
        tokenHash: hashTechnicianInvitationCode(invitationCode),
        usedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { usedAt: new Date() } },
      { new: true },
    );
    if (!invitation) {
      throw new AppError('The invitation is invalid, expired, already used, or does not match this email and specialization', 403, 'INVALID_INVITATION');
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      department,
      role: 'Technician',
      specializations: [specialization],
      status: 'Pending',
      active: false,
    });
    await recordAudit({
      actorRole: 'Public',
      action: 'account_registered',
      resourceType: 'User',
      resourceId: user._id,
      details: 'Technician registration submitted for approval',
      newStatus: 'Pending',
    });

    res.status(201).json({
      success: true,
      data: { user: serializeUser(user), approvalRequired: true },
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password, role } = req.body;
    if (!email || !password) {
      throw new AppError('Email and password are required', 400, 'VALIDATION_ERROR');
    }
    if (role !== undefined && !['Employee', 'Technician', 'Admin'].includes(role)) {
      throw new AppError('Select a valid account role', 400, 'VALIDATION_ERROR');
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select('+password');
    if (!user || !await user.comparePassword(password)) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }
    const status = user.status || (user.active ? 'Approved' : 'Deactivated');
    if (status !== 'Approved' || !user.active) {
      const code = status === 'Pending' ? 'ACCOUNT_PENDING' : status === 'Rejected' ? 'ACCOUNT_REJECTED' : 'ACCOUNT_INACTIVE';
      const message = status === 'Pending'
        ? 'Your account is awaiting administrator approval'
        : status === 'Rejected'
        ? 'Your account registration was rejected'
        : 'This account has been deactivated';
      throw new AppError(message, 403, code);
    }
    if (role && role !== user.role) {
      throw new AppError('The selected role does not match this account', 403, 'ROLE_MISMATCH');
    }

    res.status(200).json({
      success: true,
      data: serializeAuth(user),
    });
  } catch (error) {
    next(error);
  }
}

export async function me(req, res) {
  res.status(200).json({
    success: true,
    data: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      status: req.user.status || (req.user.active ? 'Approved' : 'Deactivated'),
      department: req.user.department,
      specializations: req.user.specializations,
      active: req.user.active,
      createdAt: req.user.createdAt,
    },
  });
}

export async function updateMe(req, res, next) {
  try {
    const updates = {};
    if (req.body.name !== undefined) {
      if (typeof req.body.name !== 'string' || !req.body.name.trim()) {
        throw new AppError('Name cannot be empty', 400, 'VALIDATION_ERROR');
      }
      updates.name = req.body.name.trim();
    }
    if (req.body.department !== undefined) {
      if (typeof req.body.department !== 'string') {
        throw new AppError('Department must be text', 400, 'VALIDATION_ERROR');
      }
      updates.department = req.body.department.trim();
    }
    if (Object.keys(updates).length === 0) {
      throw new AppError('No supported profile fields were provided', 400, 'VALIDATION_ERROR');
    }

    Object.assign(req.user, updates);
    await req.user.save();
    res.status(200).json({
      success: true,
      data: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        status: req.user.status || (req.user.active ? 'Approved' : 'Deactivated'),
        department: req.user.department,
        specializations: req.user.specializations,
        active: req.user.active,
        createdAt: req.user.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
      throw new AppError('Current password and a new password of at least 8 characters are required', 400, 'VALIDATION_ERROR');
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user || !await user.comparePassword(currentPassword)) {
      throw new AppError('Current password is incorrect', 401, 'INVALID_CREDENTIALS');
    }
    user.password = newPassword;
    await user.save();
    res.status(200).json({ success: true, data: { message: 'Password updated successfully' } });
  } catch (error) {
    next(error);
  }
}
