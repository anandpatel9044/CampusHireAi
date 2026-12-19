import { Router } from 'express';
import {
  createJob,
  deactivateJob,
  getJobById,
  getJobs,
  updateJob,
} from '../controllers/job.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/rbac.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createJobSchema,
  jobQuerySchema,
  updateJobSchema,
} from '../validators/job.validator.js';

const router = Router();

router.get('/', validate(jobQuerySchema, 'query'), getJobs);
router.get('/:id', getJobById);
router.post(
  '/',
  verifyToken,
  authorizeRoles('admin'),
  validate(createJobSchema, 'body'),
  createJob,
);
router.patch(
  '/:id',
  verifyToken,
  authorizeRoles('admin'),
  validate(updateJobSchema, 'body'),
  updateJob,
);
router.delete('/:id', verifyToken, authorizeRoles('admin'), deactivateJob);

export default router;
