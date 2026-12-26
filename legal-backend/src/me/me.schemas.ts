import { z } from 'zod';

// PATCH /me: the Settings page's Profile form. Send only what changed.
// An empty phone or region clears it; the business name may be empty ("your business").
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === '' ? null : value));

export const profileSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Enter your full name').max(100),
    email: z.email('Enter a valid email, like name@example.com').max(254),
    businessName: z.string().trim().max(120),
    phone: optionalText(30),
    region: optionalText(100),
  })
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to change');

export type ProfileBody = z.infer<typeof profileSchema>;
