import { z } from "zod";

const translationSchema = z.object({
  locale: z.enum(["es", "en"]),
  title: z.string().min(3).max(160),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  excerpt: z.string().max(300).nullable().optional(),
  contentJson: z.unknown(),
  contentHtml: z.string().min(1),
  seoTitle: z.string().max(160).nullable().optional(),
  seoDescription: z.string().max(300).nullable().optional(),
  readingMinutes: z.number().int().min(1).max(120),
  isPublished: z.boolean(),
});

export const articleInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    categoryId: z.string().uuid().nullable().optional(),
    featured: z.boolean().optional(),
    audioPath: z.string().nullable().optional(),
    audioTitle: z.string().max(160).nullable().optional(),
    status: z.enum(["draft", "scheduled", "published", "archived"]),
    scheduledFor: z.string().datetime().nullable().optional(),
    translations: z.array(translationSchema).min(1),
  })
  .refine((value) => value.status !== "scheduled" || Boolean(value.scheduledFor), {
    message: "La fecha de programación es obligatoria",
    path: ["scheduledFor"],
  });

export type ArticleInput = z.infer<typeof articleInputSchema>;
export type TranslationInput = z.infer<typeof translationSchema>;
