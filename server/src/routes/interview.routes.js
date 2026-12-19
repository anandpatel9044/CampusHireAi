import { Router } from 'express';
import {
  deleteInterview,
  getInterviewById,
  getMyInterviews,
  startInterview,
  submitAnswer,
  updateInterview,
} from '../controllers/interview.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  startInterviewSchema,
  submitAnswerSchema,
  updateInterviewSchema,
} from '../validators/interview.validator.js';

const router = Router();

router.use(verifyToken);

router.post('/', validate(startInterviewSchema, 'body'), startInterview);
router.post('/start', validate(startInterviewSchema, 'body'), startInterview);
router.get('/my', getMyInterviews);
router.get('/', getMyInterviews);
router.get('/:id', getInterviewById);
router.post('/:id/answer', validate(submitAnswerSchema, 'body'), submitAnswer);
router.patch('/:id', validate(updateInterviewSchema, 'body'), updateInterview);
router.delete('/:id', deleteInterview);

export default router;
