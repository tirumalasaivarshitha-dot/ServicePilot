import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import User from '../models/User.js';
import TechnicianInvitation from '../models/TechnicianInvitation.js';
import { hashTechnicianInvitationCode } from '../services/technicianInvitationService.js';
import AppError from '../utils/AppError.js';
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

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listUsers(req, res, next) {
  try {
    const { role, active, status, search } = req.query;
    const filter = {};
    if (role) filter.role = String(role);
    if (active !== undefined) filter.active = active === 'true';
    if (status) filter.status = String(status);
    if (search) {
      const safeSearch = escapeRegex(String(search).slice(0, 100));
      filter.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { email: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const users = await User.find(filter).select('-password').sort({ name: 1 });
    res.status(200).json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
}

export async function createUser(req, res, next) {
  try {
    const {
      name, email, password, department, role, specializations = [],
    } = req.body;
    if (
      typeof name !== 'string'
      || name.trim().length < 2
      || name.trim().length > 100
      || typeof email !== 'string'
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      || typeof password !== 'string'
      || password.length < 8
      || !['Employee', 'Technician'].includes(role)
      || (department !== undefined && (typeof department !== 'string' || department.length > 100))
      || (role === 'Technician' && (
        !Array.isArray(specializations)
        || specializations.length === 0
        || specializations.some((specialization) => !technicianSpecializations.includes(specialization))
      ))
    ) {
      throw new AppError('Provide valid employee or technician account details', 400, 'VALIDATION_ERROR');
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (await User.findOne({ email: normalizedEmail })) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      department,
      role,
      specializations: role === 'Technician' ? specializations : [],
      status: 'Pending',
      active: false,
    });
    await recordAudit({
      actor: req.user,
      actorRole: req.user.role,
      action: 'account_created',
      resourceType: 'User',
      resourceId: user._id,
      details: `Created pending ${role.toLowerCase()} account`,
      newStatus: 'Pending',
    });
    res.status(201).json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
}

export async function createTechnicianInvitation(req, res, next) {
  try {
    const { email, specialization } = req.body;
    if (
      typeof email !== 'string'
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      || !technicianSpecializations.includes(specialization)
    ) {
      throw new AppError('A valid email and technician specialization are required', 400, 'VALIDATION_ERROR');
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (await User.findOne({ email: normalizedEmail })) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const invitationCode = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const invitation = await TechnicianInvitation.create({
      email: normalizedEmail,
      tokenHash: hashTechnicianInvitationCode(invitationCode),
      specialization,
      expiresAt,
      createdBy: req.user._id,
    });
    await recordAudit({
      actor: req.user,
      actorRole: req.user.role,
      action: 'technician_invitation_issued',
      resourceType: 'TechnicianInvitation',
      resourceId: invitation._id,
      details: `Issued technician registration invitation for ${normalizedEmail}`,
      newStatus: 'Pending',
    });

    res.status(201).json({
      success: true,
      data: { email: normalizedEmail, specialization, invitationCode, expiresAt },
    });
  } catch (error) {
    next(error);
  }
}

export async function createTechnician(req, res, next) {
  try {
    const { name, email, password, department, specializations } = req.body;
    if (!name || !email || !password) {
      throw new AppError('Name, email and password are required', 400, 'VALIDATION_ERROR');
    }
    if (!Array.isArray(specializations) || specializations.length === 0) {
      throw new AppError('At least one specialization is required', 400, 'VALIDATION_ERROR');
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (await User.findOne({ email: normalizedEmail })) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const technician = await User.create({
      name,
      email: normalizedEmail,
      password,
      department,
      specializations,
      role: 'Technician',
      status: 'Pending',
      active: false,
    });
    await recordAudit({
      actor: req.user,
      actorRole: req.user.role,
      action: 'account_created',
      resourceType: 'User',
      resourceId: technician._id,
      details: 'Created pending technician account',
      newStatus: 'Pending',
    });

    res.status(201).json({ success: true, data: technician });
  } catch (error) {
    next(error);
  }
}

export async function updateUser(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError('Invalid user ID', 400, 'INVALID_ID');
    }

    const allowed = ['name', 'department', 'specializations', 'active'];
    const updates = {};
    for (const field of allowed) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }
    if (Object.keys(updates).length === 0) {
      throw new AppError('No supported account fields were provided', 400, 'VALIDATION_ERROR');
    }

    const user = await User.findById(req.params.id);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

    if (req.body.specializations !== undefined && user.role !== 'Technician') {
      throw new AppError('Specializations can only be configured for technicians', 400, 'VALIDATION_ERROR');
    }
    if (req.body.active !== undefined) {
      if (typeof req.body.active !== 'boolean') {
        throw new AppError('Account active state must be a boolean', 400, 'VALIDATION_ERROR');
      }
      if (req.body.active && ['Pending', 'Rejected'].includes(user.status)) {
        throw new AppError('Pending or rejected accounts must be explicitly approved', 409, 'APPROVAL_REQUIRED');
      }
      updates.status = req.body.active ? 'Approved' : 'Deactivated';
    }
    const previousStatus = user.status || (user.active ? 'Approved' : 'Deactivated');
    Object.assign(user, updates);
    await user.save();
    if (updates.status) {
      await recordAudit({
        actor: req.user,
        actorRole: req.user.role,
        action: 'account_status_changed',
        resourceType: 'User',
        resourceId: user._id,
        details: `Account status changed from ${previousStatus} to ${updates.status}`,
        previousStatus,
        newStatus: updates.status,
      });
    }

    res.status(200).json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
}

export async function updateUserStatus(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError('Invalid user ID', 400, 'INVALID_ID');
    }
    const { status } = req.body;
    if (!['Approved', 'Rejected', 'Deactivated'].includes(status)) {
      throw new AppError('Status must be Approved, Rejected, or Deactivated', 400, 'VALIDATION_ERROR');
    }

    const user = await User.findById(req.params.id);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    if (user.role === 'Admin') {
      throw new AppError('Administrator accounts cannot be changed through user approval', 409, 'INVALID_ACCOUNT_ACTION');
    }

    const previousStatus = user.status || (user.active ? 'Approved' : 'Deactivated');
    user.status = status;
    user.active = status === 'Approved';
    await user.save();
    await recordAudit({
      actor: req.user,
      actorRole: req.user.role,
      action: 'account_status_changed',
      resourceType: 'User',
      resourceId: user._id,
      details: `Account status changed from ${previousStatus} to ${status}`,
      previousStatus,
      newStatus: status,
    });
    res.status(200).json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
}
