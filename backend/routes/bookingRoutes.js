import { Router } from 'express';
import {
  createBooking,
  listBookings,
  getBookingDetail,
  updateBookingStatus,
  trackPublicBooking,
  submitReview,
} from '../controller/bookingController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/track/:trackingNumber', trackPublicBooking);
router.post('/', requireAuth, requireRole('Customer'), createBooking);
router.get('/', requireAuth, listBookings);
router.get('/:id', requireAuth, getBookingDetail);
router.patch('/:id/status', requireAuth, updateBookingStatus);
router.post('/:id/review', requireAuth, requireRole('Customer'), submitReview);

export default router;
