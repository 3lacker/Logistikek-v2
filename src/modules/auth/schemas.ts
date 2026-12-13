import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Adresse email invalide."),
  password: z.string().min(1, "Mot de passe obligatoire."),
});

export type LoginInput = z.infer<typeof loginSchema>;