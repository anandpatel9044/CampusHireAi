import { z } from 'zod';

const MONGO_OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

export const startInterviewSchema = z.object({
  jobRoleId: z
    .string()
    .trim()
    .min(1, 'Job role ID is required')
    .regex(MONGO_OBJECT_ID_REGEX, 'Invalid job role ID'),
});

export const submitAnswerSchema = z.object({
  answer: z
    .string()
    .trim()
    .min(5, 'Answer must be at least 5 characters')
    .max(3000, 'Answer must be at most 3,000 characters'),
});

export const llmEvaluationSchema = z.object({
  score: z.number().min(0).max(10),
  feedback: z.string().trim().min(1, 'Evaluation feedback is required'),
});

export const updateInterviewSchema = z.object({
  status: z.enum(['in_progress', 'completed']),
});
