import { z } from 'zod';

/**
 * Schémas des formulaires propres au front (connexion, onboarding). Les
 * schémas métier — idée, durée, ton, personnages, script — viennent de
 * @storybloc/shared et ne sont jamais redéfinis ici.
 */

const EMAIL = 'Cette adresse email ne semble pas valide.';

export const loginSchema = z.object({
  email: z.email(EMAIL),
});

/** Longueur minimale du mot de passe. Supabase refuse en dessous de 6 ; on
 *  demande 8, et le message l'annonce AVANT l'envoi plutôt qu'après. */
export const PASSWORD_MIN = 8;

export const passwordLoginSchema = z.object({
  email: z.email(EMAIL),
  // Pas de minimum à la connexion : un compte ancien peut avoir un mot de
  // passe plus court, et refuser ici révélerait sa longueur.
  password: z.string().min(1, 'Entre ton mot de passe.'),
});

export const signupSchema = z.object({
  email: z.email(EMAIL),
  password: z.string().min(PASSWORD_MIN, `Le mot de passe doit faire au moins ${PASSWORD_MIN} caractères.`),
});

export const newPasswordSchema = z.object({
  password: z.string().min(PASSWORD_MIN, `Le mot de passe doit faire au moins ${PASSWORD_MIN} caractères.`),
});

/** Code à 6 chiffres reçu par email. */
export const otpSchema = z.object({
  token: z.string().regex(/^\d{6}$/, 'Le code fait 6 chiffres.'),
});

export type PasswordLoginInput = z.infer<typeof passwordLoginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type NewPasswordInput = z.infer<typeof newPasswordSchema>;

const today = () => new Date().toISOString().slice(0, 10);

export const onboardingSchema = z.object({
  displayName: z.string().trim().min(1, 'Indique un prénom ou un pseudo.').max(40),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Indique une date de naissance valide.')
    .refine((d) => d > '1900-01-01' && d <= today(), 'Indique une date de naissance valide.'),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;

/**
 * Candidature au programme d'affiliation.
 *
 * Aucune coordonnée bancaire : le versement se fait hors ligne, on ne
 * conserve qu'un moyen de contact de paiement (PayPal, Wise…). Un IBAN dans
 * cette table serait une donnée sensible de plus à protéger pour rien.
 */
export const affiliateSchema = z.object({
  displayName: z.string().trim().min(1, 'Indique un nom ou un pseudo.').max(60),
  tiktok: z
    .string()
    .trim()
    .transform((v) => v.replace(/^@/, '').replace(/^.*tiktok\.com\/@/, '').split(/[/?]/)[0] ?? '')
    .pipe(z.string().regex(/^[A-Za-z0-9._]{1,24}$/, 'Indique ton pseudo TikTok, sans le @.')),
  socials: z.string().trim().max(500).optional(),
  email: z.email('Cette adresse email ne semble pas valide.').optional().or(z.literal('')),
  payout: z.string().trim().max(120).optional(),
  accept: z.literal(true, 'Il faut accepter les conditions pour rejoindre le programme.'),
});

export type AffiliateInput = z.infer<typeof affiliateSchema>;
