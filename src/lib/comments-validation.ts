import { z } from "zod";

export const commentBodySchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(z.string().min(1).max(2000));

export const commentIdSchema = z.string().uuid();
export const postIdSchema = z.string().uuid();

export const commentReportSchema = z.object({
  commentId: commentIdSchema,
  reason: z.enum(["spam", "abuse", "offtopic", "other"]),
  details: z.string().max(500).optional(),
});
