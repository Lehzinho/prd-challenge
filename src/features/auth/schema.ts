import { z } from "zod";

// BR15: emails are compared and stored lowercase, so uniqueness ignores case.
const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email"));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required"),
});

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80, "Name is too long"),
  email,
  // A10: bcrypt ignores bytes past 72.
  password: z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
  role: z.enum(["CLIENT", "PHOTOGRAPHER"], { error: "Choose client or photographer" }),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
