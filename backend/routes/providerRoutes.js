import { Router } from 'express';
import {
  getMyProfile,
  submitApplication,
  addAvailabilitySlot,
  removeAvailabilitySlot,
  reviewApplication,
} from '../controller/providerController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { uploadProviderDocs } from '../middleware/upload.js';

const router = Router();

router.get('/me', requireAuth, requireRole('Provider'), getMyProfile);
router.post(
  '/apply',
  requireAuth,
  requireRole('Provider'),
  uploadProviderDocs.array('documents', 4),
  submitApplication
);
router.post('/availability', requireAuth, requireRole('Provider'), addAvailabilitySlot);
router.delete('/availability/:slotId', requireAuth, requireRole('Provider'), removeAvailabilitySlot);
router.patch('/:providerId/review', requireAuth, requireRole('Admin'), reviewApplication);

export default router;
