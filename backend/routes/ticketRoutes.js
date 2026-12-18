import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  addComment,
  archiveTicket,
  assignTicket,
  createTicket,
  getTicket,
  getTicketHistory,
  listTickets,
  listFeedback,
  listTicketHistory,
  restoreTicket,
  revokeTicket,
  submitFeedback,
  updateStatus,
  updatePriority,
  updateTicket,
} from '../controllers/ticketController.js';

const router = Router();

router.use(authenticate);
router.get('/feedback', authorize('Admin'), listFeedback);
router.get('/feedback/received', authorize('Technician'), listFeedback);
router.get('/history', authorize('Employee', 'Technician', 'Admin'), listTicketHistory);
router.post('/', authorize('Employee', 'Admin'), createTicket);
router.get('/', authorize('Employee', 'Technician', 'Admin'), listTickets);
router.patch('/:id/priority', authorize('Admin'), updatePriority);
router.patch('/:id/archive', authorize('Admin'), archiveTicket);
router.patch('/:id/restore', authorize('Admin'), restoreTicket);
router.post('/:id/revoke', authorize('Employee', 'Admin'), revokeTicket);
router.get('/:id/history', authorize('Employee', 'Technician', 'Admin'), getTicketHistory);
router.patch('/:id', authorize('Admin'), updateTicket);
router.get('/:id', authorize('Employee', 'Technician', 'Admin'), getTicket);
router.patch('/:id/status', authorize('Employee', 'Technician', 'Admin'), updateStatus);
router.patch('/:id/assign', authorize('Admin'), assignTicket);
router.post('/:id/comments', authorize('Employee', 'Technician', 'Admin'), addComment);
router.post('/:id/feedback', authorize('Employee'), submitFeedback);

export default router;
