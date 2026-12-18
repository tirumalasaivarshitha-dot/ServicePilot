import mongoose from 'mongoose';

const slaPolicySchema = new mongoose.Schema({
  key: { type: String, enum: ['default'], default: 'default', unique: true },
  responseHours: {
    Critical: { type: Number, min: 0.25, max: 720, default: 1 },
    High: { type: Number, min: 0.25, max: 720, default: 4 },
    Medium: { type: Number, min: 0.25, max: 720, default: 24 },
    Low: { type: Number, min: 0.25, max: 720, default: 48 },
  },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

export default mongoose.model('SlaPolicy', slaPolicySchema);
