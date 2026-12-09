import { fr } from '@/messages/fr';

/**
 * Traduit une erreur d'authentification Supabase en une phrase française.
 *
 * On lit `code` en priorité : c'est un identifiant stable (documenté sous le
 * nom d'« error codes »), là où `message` est un texte anglais qui change
 * d'une version à l'autre. Le repli sur le message n'est là que pour les
 * déploiements plus anciens, qui ne renvoyaient pas encore de code.
 *
 * Règle de fond : à la connexion, on ne dit JAMAIS si c'est l'email ou le
 * mot de passe qui est faux. Le dire transformerait le formulaire en
 * détecteur de comptes existants.
 */
export interface AuthLikeError {
  code?: string;
  status?: number;
  message?: string;
}

const A = () => fr.auth;

export function authMessage(error: AuthLikeError | null | undefined): string {
  if (!error) return A().error;
  const code = error.code ?? '';
  const message = (error.message ?? '').toLowerCase();
  const dit = (...mots: string[]) => mots.some((m) => message.includes(m));

  // Trop de tentatives : Supabase renvoie 429, parfois sans code.
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || error.status === 429 || dit('rate limit', 'too many requests', 'for security purposes'))
    return A().errRateLimited;

  if (code === 'email_not_confirmed' || dit('email not confirmed')) return A().errNotConfirmed;
  if (code === 'invalid_credentials' || dit('invalid login credentials')) return A().errBadCredentials;
  if (code === 'user_already_exists' || code === 'email_exists' || dit('already registered', 'user already registered'))
    return A().errUserExists;
  if (code === 'weak_password' || dit('password is too weak', 'pwned')) return A().errPasswordWeak;
  if (code === 'same_password' || dit('should be different from the old password')) return A().errSamePassword;
  if (dit('password should be at least')) return A().errPasswordShort;
  if (code === 'otp_expired' || code === 'otp_disabled' || dit('token has expired', 'invalid otp', 'token is invalid'))
    return A().errCodeInvalid;

  // Fournisseur OAuth pas encore activé dans le projet Supabase : le visiteur
  // n'a pas à lire « Unsupported provider ».
  if (code === 'provider_disabled' || code === 'validation_failed' || dit('provider is not enabled', 'unsupported provider'))
    return A().errGoogleSoon;

  return A().error;
}

/** Vrai quand l'erreur signifie « Google n'est pas encore branché ». */
export function isProviderDisabled(error: AuthLikeError | null | undefined): boolean {
  if (!error) return false;
  const message = (error.message ?? '').toLowerCase();
  return (
    error.code === 'provider_disabled' ||
    message.includes('provider is not enabled') ||
    message.includes('unsupported provider')
  );
}
