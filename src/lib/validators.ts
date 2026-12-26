import { z } from "zod";

/** Sign-in form (admin + customer share the same credentials provider). */
export const signInSchema = z.object({
  email: z.string().email().transform((v) => v.toLowerCase().trim()),
  password: z.string().min(1).max(200),
});

export type SignInInput = z.infer<typeof signInSchema>;
