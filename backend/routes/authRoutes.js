import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  changePassword,
  login,
  me,
  register,
  registerTechnician,
  updateMe,
} from '../controllers/authController.js';

const router = Router();

router.post('/register', register);
router.post('/register/technician', registerTechnician);
router.post('/login', login);
router.get('/me', authenticate, me);
router.patch('/me', authenticate, updateMe);
router.patch('/password', authenticate, changePassword);

export default router;
