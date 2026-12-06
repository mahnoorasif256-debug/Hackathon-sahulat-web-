import { Router } from 'express';
import {
  listBookingMessages,
  sendBookingMessage,
} from '../controller/chatController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/:bookingId', requireAuth, listBookingMessages);
router.post('/:bookingId', requireAuth, sendBookingMessage);

export default router;