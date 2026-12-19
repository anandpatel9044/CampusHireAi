import { Router } from 'express';
import {
  analyzeResume,
  createScan,
  deleteScan,
  getMyScans,
  getScanById,
  getStudentScans,
  updateScan,
} from '../controllers/scan.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { upload } from '../middlewares/upload.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { analyzeScanSchema, updateScanSchema } from '../validators/scan.validator.js';

const router = Router();

router.post('/', verifyToken, upload.single('resume'), createScan);
router.get('/my', verifyToken, getMyScans);
router.get('/', verifyToken, getStudentScans);
router.get('/:id', verifyToken, getScanById);
router.post('/analyze', verifyToken, validate(analyzeScanSchema, 'body'), analyzeResume);
router.patch('/:id', verifyToken, validate(updateScanSchema, 'body'), updateScan);
router.delete('/:id', verifyToken, deleteScan);

export default router;
