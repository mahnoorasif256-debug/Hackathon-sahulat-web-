import { Router } from 'express';
import {
  getAdminBootstrapStatus,
  register,
  login,
  me,
  logout,
  topupWallet,
} from '../controller/authController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/admin-bootstrap-status', getAdminBootstrapStatus);
router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', requireAuth, me);
router.post('/wallet/topup', requireAuth, requireRole('Customer'), topupWallet);

export default router;
