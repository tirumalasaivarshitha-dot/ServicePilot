import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  createUser,
  createTechnician,
  createTechnicianInvitation,
  listUsers,
  updateUser,
  updateUserStatus,
} from '../controllers/userController.js';

const router = Router();

router.use(authenticate, authorize('Admin'));
router.get('/', listUsers);
router.post('/', createUser);
router.post('/technician-invitations', createTechnicianInvitation);
router.post('/technicians', createTechnician);
router.patch('/:id/status', updateUserStatus);
router.patch('/:id', updateUser);

export default router;
