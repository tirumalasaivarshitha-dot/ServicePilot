import mongoose from 'mongoose';
import KnowledgeArticle from '../models/KnowledgeArticle.js';
import AppError from '../utils/AppError.js';

export async function listArticles(req, res, next) {
  try {
    const { search, category } = req.query;
    const filter = {};
    if (category) filter.category = String(category);
    if (search) filter.$text = { $search: String(search).slice(0, 100) };

    const articles = await KnowledgeArticle.find(filter)
      .select('-feedback')
      .populate('createdBy', 'name email')
      .sort({ updatedAt: -1 });
    res.status(200).json({ success: true, data: articles });
  } catch (error) {
    next(error);
  }
}

export async function getArticle(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError('Invalid article ID', 400, 'INVALID_ID');
    }
    const article = await KnowledgeArticle.findById(req.params.id).populate('createdBy', 'name');
    if (!article) throw new AppError('Article not found', 404, 'ARTICLE_NOT_FOUND');
    const feedback = article.feedback || [];
    const articleData = article.toObject();
    delete articleData.feedback;
    res.status(200).json({
      success: true,
      data: {
        ...articleData,
        helpfulCount: feedback.filter((item) => item.helpful).length,
        notHelpfulCount: feedback.filter((item) => !item.helpful).length,
        userVote: feedback.find((item) => item.user.equals(req.user._id))?.helpful ?? null,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function submitArticleFeedback(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError('Invalid article ID', 400, 'INVALID_ID');
    }
    if (typeof req.body.helpful !== 'boolean') {
      throw new AppError('Feedback must indicate whether the article was helpful', 400, 'VALIDATION_ERROR');
    }
    const article = await KnowledgeArticle.findById(req.params.id);
    if (!article) throw new AppError('Article not found', 404, 'ARTICLE_NOT_FOUND');
    const existing = article.feedback.find((item) => item.user.equals(req.user._id));
    if (existing) {
      existing.helpful = req.body.helpful;
      existing.updatedAt = new Date();
    } else {
      article.feedback.push({ user: req.user._id, helpful: req.body.helpful });
    }
    await article.save();
    const helpfulCount = article.feedback.filter((item) => item.helpful).length;
    res.status(200).json({
      success: true,
      data: { helpfulCount, notHelpfulCount: article.feedback.length - helpfulCount, userVote: req.body.helpful },
    });
  } catch (error) {
    next(error);
  }
}

export async function createArticle(req, res, next) {
  try {
    const { title, content, category, keywords } = req.body;
    if (!title || !content || !category) {
      throw new AppError('Title, content and category are required', 400, 'VALIDATION_ERROR');
    }
    const article = await KnowledgeArticle.create({
      title,
      content,
      category,
      keywords: Array.isArray(keywords) ? keywords : [],
      createdBy: req.user._id,
    });
    res.status(201).json({ success: true, data: article });
  } catch (error) {
    next(error);
  }
}

export async function updateArticle(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError('Invalid article ID', 400, 'INVALID_ID');
    }
    const allowed = ['title', 'content', 'category', 'keywords'];
    const updates = {};
    for (const field of allowed) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }
    const article = await KnowledgeArticle.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true },
    );
    if (!article) throw new AppError('Article not found', 404, 'ARTICLE_NOT_FOUND');
    res.status(200).json({ success: true, data: article });
  } catch (error) {
    next(error);
  }
}

export async function deleteArticle(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError('Invalid article ID', 400, 'INVALID_ID');
    }
    const article = await KnowledgeArticle.findByIdAndDelete(req.params.id);
    if (!article) throw new AppError('Article not found', 404, 'ARTICLE_NOT_FOUND');
    res.status(200).json({ success: true, data: { id: article._id } });
  } catch (error) {
    next(error);
  }
}
