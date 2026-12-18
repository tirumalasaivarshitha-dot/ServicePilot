import mongoose from 'mongoose';

const technicianInvitationSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    tokenHash: { type: String, required: true, unique: true },
    specialization: {
      type: String,
      required: true,
      enum: [
        'Network',
        'Hardware',
        'Software',
        'Security',
        'Cloud Infrastructure',
        'Access Management',
        'Email and Communication',
        'Other',
      ],
    },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

technicianInvitationSchema.index({ email: 1, expiresAt: 1, usedAt: 1 });

export default mongoose.model('TechnicianInvitation', technicianInvitationSchema);
