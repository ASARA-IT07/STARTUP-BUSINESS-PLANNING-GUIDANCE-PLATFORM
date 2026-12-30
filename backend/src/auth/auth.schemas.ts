import { z } from 'zod';

// Request bodies, checked before the route runs: a bad body gets a 400 listing what's wrong.
// Same rules as the frontend's Sign up form (frontend/src/app/signup/page.tsx).

export const signUpSchema = z.object({
  fullName: z.string().trim().min(1, 'Enter your full name').max(100),
  email: z.email('Enter a valid email, like name@example.com').max(254),
  password: z.string().min(8, 'Use at least 8 characters').max(200),
  businessName: z.string().trim().max(120).optional(),
  region: z.string().trim().max(100).optional(),
});
export type SignUpBody = z.infer<typeof signUpSchema>;

// No length rules at sign-in: passwords set under older rules must still work.
export const logInSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email'),
  password: z.string().min(1, 'Enter your password').max(200),
});
export type LogInBody = z.infer<typeof logInSchema>;
