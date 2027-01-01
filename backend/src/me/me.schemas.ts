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

const hexColour = z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a colour like #335e48').toLowerCase();
const blockId = z.string().regex(/^[a-z][a-zA-Z0-9-]{0,39}$/);
const blockList = z.array(blockId).max(30);

export const themeSchema = z.object({ brand: hexColour, accent: hexColour.nullable() }).strict();

export const dashboardLayoutSchema = z
  .object({
    order: blockList,
    hidden: blockList,
    sizes: z
      .record(blockId, z.enum(['narrow', 'wide', 'full']))
      .refine((sizes) => Object.keys(sizes).length <= 30, 'Too many blocks'),
  })
  .strict();

// PATCH /me/preferences: send only what changed; null puts the default back.
export const preferencesSchema = z
  .object({
    theme: themeSchema.nullable(),
    dashboardLayout: dashboardLayoutSchema.nullable(),
  })
  .partial()
  .strict()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to change');

export type PreferencesBody = z.infer<typeof preferencesSchema>;
export type Preferences = {
  theme: z.infer<typeof themeSchema> | null;
  dashboardLayout: z.infer<typeof dashboardLayoutSchema> | null;
};
