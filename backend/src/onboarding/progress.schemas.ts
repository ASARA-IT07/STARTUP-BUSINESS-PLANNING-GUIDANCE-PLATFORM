import { z } from 'zod';

// The same shape the frontend keeps today (frontend/src/lib/onboarding/progress.ts):
//   { answers, currentId, completed? }
// Question ids aren't listed here on purpose: the question editor can change them.
// The backend only checks the shape and size, so nobody can store junk or huge data.

const questionId = z
  .string()
  .regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,49}$/, 'Question ids are letters, digits, - or _ (up to 50)');

// One choice ("physical") or several (["online", "shop"]).
const answer = z.union([z.string().max(500), z.array(z.string().max(200)).max(20)]);

export const progressSchema = z.object({
  answers: z
    .record(questionId, answer)
    .refine((answers) => Object.keys(answers).length <= 50, 'At most 50 answers'),
  /** The question the user is on. */
  currentId: questionId,
  /** True once they confirm on the Review page. Leaving it out (or false) means not finished. */
  completed: z.boolean().optional().default(false),
});

export type ProgressBody = z.infer<typeof progressSchema>;

export type Progress = {
  answers: Record<string, string | string[]>;
  currentId: string;
  completed: boolean;
  /** When they first finished, or null. */
  completedAt: Date | null;
  updatedAt: Date;
};
