import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  helpful: { type: Boolean, required: true },
  updatedAt: { type: Date, default: Date.now },
}, { _id: false });

const knowledgeArticleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    content: { type: String, required: true, trim: true, maxlength: 10000 },
    category: {
      type: String,
      required: true,
      enum: ['Network', 'Hardware', 'Software', 'Security', 'Cloud Infrastructure', 'Access Management', 'Email and Communication', 'Other'],
    },
    keywords: [{ type: String, trim: true, maxlength: 50 }],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    feedback: { type: [feedbackSchema], default: [] },
  },
  { timestamps: true },
);

knowledgeArticleSchema.index({ title: 'text', content: 'text', keywords: 'text' });

export default mongoose.model('KnowledgeArticle', knowledgeArticleSchema);
