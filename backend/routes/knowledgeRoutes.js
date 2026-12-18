import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  createArticle,
  deleteArticle,
  getArticle,
  listArticles,
  submitArticleFeedback,
  updateArticle,
} from '../controllers/knowledgeController.js';

const router = Router();

router.get('/', authenticate, listArticles);
router.get('/:id', authenticate, getArticle);
router.post('/:id/feedback', authenticate, submitArticleFeedback);
router.post('/', authenticate, authorize('Admin'), createArticle);
router.patch('/:id', authenticate, authorize('Admin'), updateArticle);
router.delete('/:id', authenticate, authorize('Admin'), deleteArticle);

export default router;
