import { Router } from 'express';
import {
  payBookingWithWallet,
  getReceipt,
  listMyPayments,
} from '../controller/paymentController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/', requireAuth, listMyPayments);
router.post('/:bookingId/pay', requireAuth, requireRole('Customer'), payBookingWithWallet);
router.get('/:bookingId/receipt', requireAuth, getReceipt);

export default router;
