import { z } from 'zod';

const MONGO_OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

export const createScanSchema = z.object({
  jobRoleId: z
    .string()
    .trim()
    .min(1, 'Target job role ID is required')
    .regex(MONGO_OBJECT_ID_REGEX, 'Invalid target job role ID'),
});

export const llmScanOutputSchema = z.object({
  heuristicScore: z.number().min(0).max(100),
  matchedSkills: z.array(z.string()),
  missingSkills: z.array(z.string()),
  feedback: z.string().trim().min(1, 'Feedback is required'),
});

export const analyzeScanSchema = z.object({
  jobRoleId: z
    .string({ required_error: 'Target job role ID is required' })
    .trim()
    .min(1, 'Target job role ID is required'),
  originalFileName: z
    .string()
    .trim()
    .max(200)
    .optional()
    .default('resume.txt'),
  resumeText: z
    .string({ required_error: 'Resume text is required' })
    .trim()
    .min(25, 'Resume content must be at least 25 characters')
    .max(30000, 'Resume content cannot exceed 30,000 characters'),
});

export const updateScanSchema = analyzeScanSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update the resume scan',
  });
