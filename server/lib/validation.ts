import { z } from 'zod';

export const localeEnum = z.enum(['en', 'si', 'ta']);

export const intentionEnum = z.enum([
  'DATING',
  'FRIENDSHIP',
  'SERIOUS',
  'LONG_TERM',
  'MARRIAGE',
  'OPEN',
]);

export const registerSchema = z
  .object({
    displayName: z.string().trim().min(2, 'Display name must be at least 2 characters').max(60),
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(180),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[A-Za-z]/, 'Password must include a letter')
      .regex(/[0-9]/, 'Password must include a number'),
    confirmPassword: z.string(),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
    acceptTerms: z.literal(true, {
      message: 'You must accept the terms of service',
    }),
    acceptPrivacy: z.literal(true, {
      message: 'You must accept the privacy policy',
    }),
    preferredLocale: localeEnum.optional().default('en'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128)
      .regex(/[A-Za-z]/, 'Password must include a letter')
      .regex(/[0-9]/, 'Password must include a number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const profileUpdateSchema = z.object({
  display_name: z.string().trim().min(2).max(60),
  gender: z.string().trim().max(40).optional().default(''),
  bio: z.string().trim().max(800).optional().default(''),
  profession: z.string().trim().max(80).optional().default(''),
  education: z.string().trim().max(80).optional().default(''),
  lifestyle: z.string().trim().max(120).optional().default(''),
  relationship_intention: intentionEnum,
  preferred_connections: z.array(intentionEnum).min(1).max(6),
  languages: z.array(z.string().trim().min(1).max(30)).min(1).max(10),
  interests: z.array(z.string().trim().min(1).max(40)).max(20),
  hobbies: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
  country_code: z.string().trim().min(2).max(3).default('LK'),
  country_name: z.string().trim().min(2).max(80).default('Sri Lanka'),
  province_id: z.number().int().positive().nullable().optional(),
  district_id: z.number().int().positive().nullable().optional(),
  city: z.string().trim().max(80).optional().default(''),
  is_paused: z.boolean().optional(),
  show_in_discovery: z.boolean().optional(),
  show_location: z.boolean().optional(),
  show_online_status: z.boolean().optional(),
  show_read_receipts: z.boolean().optional(),
  show_profile_publicly: z.boolean().optional(),
});

export const preferencesUpdateSchema = z.object({
  min_age: z.number().int().min(18).max(99),
  max_age: z.number().int().min(18).max(99),
  preferred_genders: z.array(z.string().max(40)).max(10).default([]),
  preferred_intentions: z.array(intentionEnum).max(6).default([]),
  preferred_languages: z.array(z.string().max(30)).max(10).default([]),
  preferred_country: z.string().max(3).default(''),
  preferred_province_id: z.number().int().positive().nullable().optional(),
  preferred_district_id: z.number().int().positive().nullable().optional(),
  notify_matches: z.boolean().optional(),
  notify_messages: z.boolean().optional(),
  notify_groups: z.boolean().optional(),
  notify_announcements: z.boolean().optional(),
});

export const swipeSchema = z.object({
  targetId: z.string().uuid(),
  action: z.enum(['LIKE', 'PASS']),
});

export const messageCreateSchema = z.object({
  content: z.string().trim().min(1, 'Message cannot be empty').max(2000),
});

export const groupCreateSchema = z.object({
  name: z.string().trim().min(3).max(80),
  description: z.string().trim().max(600).default(''),
  category: z.string().trim().min(2).max(40).default('GENERAL'),
  privacy: z.enum(['PUBLIC', 'PRIVATE']).default('PUBLIC'),
});

export const groupPostSchema = z.object({
  title: z.string().trim().max(120).optional().default(''),
  content: z.string().trim().min(1).max(3000),
  is_announcement: z.boolean().optional().default(false),
});

export const reportCreateSchema = z.object({
  reportedUserId: z.string().uuid().optional(),
  category: z.enum([
    'FAKE_PROFILE',
    'IMPERSONATION',
    'HARASSMENT',
    'THREATS',
    'UNWANTED_SEXUAL_CONTENT',
    'SPAM',
    'SCAM',
    'FINANCIAL_REQUEST',
    'UNDERAGE_ACCOUNT',
    'INAPPROPRIATE_IMAGE',
    'HATE_SPEECH',
    'OTHER',
  ]),
  description: z.string().trim().min(10, 'Please describe the issue briefly (at least 10 characters)').max(1500),
  contextType: z.enum(['PROFILE', 'MESSAGE', 'CHATROOM', 'GROUP', 'RANDOM_CHAT']).default('PROFILE'),
  contextId: z.string().max(120).optional(),
});

export const adminClaimSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(180),
    displayName: z.string().trim().min(2).max(60).default('Platform Administrator'),
    password: z
      .string()
      .min(10, 'Admin password must be at least 10 characters')
      .max(128)
      .regex(/[A-Za-z]/, 'Must include a letter')
      .regex(/[0-9]/, 'Must include a number'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });
