import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password is too long.')
  .regex(/[A-Za-z]/, 'Password must include a letter.')
  .regex(/[0-9]/, 'Password must include a number.');

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Username must be at least 3 characters.')
  .max(24, 'Username must be at most 24 characters.')
  .regex(/^[a-z0-9_]+$/, 'Only lowercase letters, numbers, and underscores.');

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: passwordSchema,
  username: usernameSchema,
  displayName: z.string().trim().min(2).max(50),
  city: z.string().trim().max(80).optional().default(''),
  country: z.string().trim().length(2).optional().default('IN'),
  ageVerified18Plus: z.literal(true, {
    errorMap: () => ({ message: 'You must confirm you are 18 or older to join Ajeeb.' }),
  }),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16),
  password: passwordSchema,
});

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(2).max(50).optional(),
  bio: z.string().trim().max(400).optional(),
  avatarUrl: z.string().trim().url().or(z.string().startsWith('/api/uploads/')).nullable().optional(),
  locationCity: z.string().trim().max(80).optional(),
  locationRegion: z.string().trim().max(80).optional(),
  locationCountry: z.string().trim().length(2).optional(),
  interests: z.array(z.string().trim().min(1).max(32)).max(15).optional(),
  skills: z.array(z.string().trim().min(1).max(32)).max(15).optional(),
  profileVisibility: z.enum(['public', 'connections', 'private']).optional(),
  showLocation: z.boolean().optional(),
  allowMessagesFrom: z.enum(['everyone', 'connections', 'task_participants']).optional(),
  datingOptIn: z.boolean().optional(),
  notificationPrefs: z
    .object({
      email_applications: z.boolean(),
      email_messages: z.boolean(),
      email_payments: z.boolean(),
      email_connections: z.boolean(),
      email_security: z.boolean(),
    })
    .optional(),
});

export const taskCreateSchema = z
  .object({
    title: z.string().trim().min(5, 'Give your task a punchy title (5+ chars).').max(100),
    description: z.string().trim().min(20, 'Tell people what the mission is (20+ chars).').max(3000),
    completionRequirements: z.string().trim().max(1000).optional().default(''),
    categoryId: z.string().trim().min(2),
    taskType: z.enum(['paid', 'free']),
    rewardAmountMajor: z.number().min(0).max(500000).optional().default(0),
    currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional().default('INR'),
    locationMode: z.enum(['remote', 'in_person', 'hybrid']).default('remote'),
    city: z.string().trim().max(80).optional().default(''),
    region: z.string().trim().max(80).optional().default(''),
    country: z.string().trim().length(2).optional().default('IN'),
    visibility: z.enum(['public', 'restricted']).default('public'),
    consentRequired: z.boolean().optional().default(false),
    giftTitle: z.string().trim().max(100).optional().default(''),
    deadlineAt: z.string().datetime().nullable().optional(),
    status: z.enum(['draft', 'active']).optional().default('active'),
    media: z
      .array(
        z.object({
          storageKey: z.string().min(1).max(300),
          publicUrl: z.string().min(1).max(600),
          mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
          sizeBytes: z.number().int().positive().max(5 * 1024 * 1024),
        })
      )
      .max(4)
      .optional()
      .default([]),
  })
  .refine((d) => (d.taskType === 'paid' ? d.rewardAmountMajor >= 199 || d.currency !== 'INR' : true), {
    message: 'Minimum reward for paid INR bounties is ₹199.',
    path: ['rewardAmountMajor'],
  })
  .refine((d) => (d.taskType === 'paid' ? d.rewardAmountMajor > 0 : true), {
    message: 'Paid tasks must have a reward greater than 0.',
    path: ['rewardAmountMajor'],
  });

export const applicationCreateSchema = z.object({
  pitch: z.string().trim().min(10, 'Write at least 10 characters on why you are in.').max(1000),
  proposedAmountMajor: z.number().min(0).max(500000).nullable().optional(),
  consentAcknowledged: z.boolean().optional().default(false),
});

export const messageCreateSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  attachmentUrl: z.string().max(600).nullable().optional(),
  attachmentMime: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']).nullable().optional(),
});

export const reviewCreateSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(800).optional().default(''),
});

export const reportCreateSchema = z.object({
  targetType: z.enum(['task', 'user', 'message', 'review']),
  targetId: z.string().trim().min(1),
  reason: z.enum([
    'illegal_activity',
    'harassment',
    'scam_or_fraud',
    'non_consensual',
    'dangerous_challenge',
    'spam',
    'inappropriate_content',
    'other',
  ]),
  details: z.string().trim().max(1000).optional().default(''),
});
