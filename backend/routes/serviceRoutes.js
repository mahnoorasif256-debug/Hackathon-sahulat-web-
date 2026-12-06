import { Router } from 'express';
import {
  listServices,
  listPublicProviders,
  getPolicies,
  serveSampleDoc,
} from '../controller/serviceController.js';

const router = Router();

router.get('/', listServices);
router.get('/providers', listPublicProviders);
router.get('/policies', getPolicies);
router.get('/sample-doc/:filename', serveSampleDoc);

export default router;
