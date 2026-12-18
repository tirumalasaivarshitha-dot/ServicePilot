import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  getDashboardStats,
  getEmployeeDashboard,
  getTechnicianDashboard,
} from '../controllers/dashboardController.js';

const router = Router();

router.get('/employee', authenticate, authorize('Employee'), getEmployeeDashboard);
router.get('/technician', authenticate, authorize('Technician'), getTechnicianDashboard);
router.get('/stats', authenticate, authorize('Admin'), getDashboardStats);

export default router;
