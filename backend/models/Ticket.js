import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema({
  action: {
    type: String,
    enum: [
      'created',
      'assigned',
      'reassigned',
      'status_changed',
      'comment_added',
      'resolved',
      'reopened',
      'revoked',
      'archived',
      'restored',
      'priority_changed',
      'ticket_updated',
      'feedback_submitted',
    ],
    required: true,
  },
  details: { type: String, trim: true, maxlength: 1000 },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  performedByRole: { type: String, enum: ['Employee', 'Technician', 'Admin'] },
  previousStatus: { type: String },
  newStatus: { type: String },
  reason: { type: String, trim: true, maxlength: 1000 },
  createdAt: { type: Date, default: Date.now },
}, { _id: false });

const resolutionReportSchema = new mongoose.Schema({
  problemIdentified: { type: String, required: true, trim: true, maxlength: 2000 },
  rootCause: { type: String, required: true, trim: true, maxlength: 2000 },
  troubleshootingSteps: { type: String, required: true, trim: true, maxlength: 5000 },
  solutionImplemented: { type: String, required: true, trim: true, maxlength: 5000 },
  preventionRecommendations: { type: String, required: true, trim: true, maxlength: 3000 },
  additionalNotes: { type: String, trim: true, maxlength: 3000, default: '' },
  technician: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  resolvedAt: { type: Date, required: true },
}, { _id: false });

const commentSchema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  createdAt: { type: Date, default: Date.now },
});

const ticketSchema = new mongoose.Schema(
  {
    ticketId: { type: String, unique: true, required: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 160 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 5000 },
    category: {
      type: String,
      required: true,
      enum: ['Network', 'Hardware', 'Software', 'Security', 'Cloud Infrastructure', 'Access Management', 'Email and Communication', 'Other'],
    },
    impact: { type: String, required: true, enum: ['High', 'Medium', 'Low'] },
    urgency: { type: String, required: true, enum: ['High', 'Medium', 'Low'] },
    priority: { type: String, required: true, enum: ['Critical', 'High', 'Medium', 'Low'] },
    status: {
      type: String,
      required: true,
      enum: ['Open', 'Assigned', 'In Progress', 'On Hold', 'Resolved', 'Closed', 'Reopened', 'Revoked'],
      default: 'Open',
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedTechnician: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    slaDeadline: { type: Date, required: true, index: true },
    resolvedAt: { type: Date, default: null },
    resolutionNotes: { type: String, trim: true, maxlength: 5000, default: '' },
    resolutionReport: { type: resolutionReportSchema, default: null },
    revokedAt: { type: Date, default: null },
    revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    revocationReason: { type: String, trim: true, maxlength: 1000, default: '' },
    archivedAt: { type: Date, default: null },
    archivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    archiveReason: { type: String, trim: true, maxlength: 1000, default: '' },
    reopenReason: { type: String, trim: true, maxlength: 1000, default: '' },
    comments: [commentSchema],
    activityHistory: [activitySchema],
    feedbackRating: { type: Number, min: 1, max: 5, default: null },
    responseTimeRating: { type: Number, min: 1, max: 5, default: null },
    technicalKnowledgeRating: { type: Number, min: 1, max: 5, default: null },
    communicationRating: { type: Number, min: 1, max: 5, default: null },
    solutionQualityRating: { type: Number, min: 1, max: 5, default: null },
    feedbackComment: { type: String, trim: true, maxlength: 1000, default: '' },
    issueResolved: { type: Boolean, default: null },
    feedbackSubmittedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

ticketSchema.index({ status: 1, priority: 1, createdAt: -1 });
ticketSchema.index({ title: 'text', description: 'text' });

export default mongoose.model('Ticket', ticketSchema);
