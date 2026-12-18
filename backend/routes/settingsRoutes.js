import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { getSlaSettings, updateSlaSettings } from '../controllers/settingsController.js';

const router = Router();

router.use(authenticate);
router.get('/sla', getSlaSettings);
router.put('/sla', authorize('Admin'), updateSlaSettings);

export default router;
