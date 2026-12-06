import { Router } from 'express';
import {
  getDashboardAnalytics,
  listAllProviders,
  exportBookingsCsv,
} from '../controller/adminController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth, requireRole('Admin'));

router.get('/analytics', getDashboardAnalytics);
router.get('/providers', listAllProviders);
router.get('/export-csv', exportBookingsCsv);

export default router;
