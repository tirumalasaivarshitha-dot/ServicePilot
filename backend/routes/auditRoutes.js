import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { listAuditLogs } from '../controllers/auditController.js';

const router = Router();

router.get('/', authenticate, authorize('Admin'), listAuditLogs);

export default router;
