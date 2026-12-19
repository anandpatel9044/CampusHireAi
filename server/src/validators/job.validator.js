import { z } from 'zod';

export const createJobSchema = z.object({
  title: z
    .string({ required_error: 'Job title is required' })
    .trim()
    .min(2, 'Job title must be at least 2 characters')
    .max(120, 'Job title must be at most 120 characters'),
  company: z
    .string({ required_error: 'Company name is required' })
    .trim()
    .min(2, 'Company name must be at least 2 characters')
    .max(120, 'Company name must be at most 120 characters'),
  description: z
    .string()
    .trim()
    .max(5000, 'Description must be at most 5000 characters')
    .optional()
    .default(''),
  requiredSkills: z
    .array(z.string().trim().min(1, 'Skill cannot be empty'))
    .min(1, 'At least one required skill must be provided'),
  location: z.string().trim().max(120).optional(),
  ctcLpa: z.coerce.number().min(0, 'CTC cannot be negative').max(500).optional(),
  experienceLevel: z.string().trim().max(80).optional(),
});

export const updateJobSchema = createJobSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update the job role',
  });

export const jobQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(120).optional().default(''),
  sortBy: z
    .enum(['newest', 'oldest', 'title', 'company', 'ctc'])
    .optional()
    .default('newest'),
});
