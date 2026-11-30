import { z } from 'zod';

/**
 * Schémas des formulaires propres au front (connexion, onboarding). Les
 * schémas métier — idée, durée, ton, personnages, script — viennent de
 * @storybloc/shared et ne sont jamais redéfinis ici.
 */

export const loginSchema = z.object({
  email: z.email('Cette adresse email ne semble pas valide.'),
});

const today = () => new Date().toISOString().slice(0, 10);

export const onboardingSchema = z.object({
  displayName: z.string().trim().min(1, 'Indique un prénom ou un pseudo.').max(40),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Indique une date de naissance valide.')
    .refine((d) => d > '1900-01-01' && d <= today(), 'Indique une date de naissance valide.'),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;
