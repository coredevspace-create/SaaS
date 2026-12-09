import 'server-only';

/**
 * ENVOI D'EMAILS DE SERVICE.
 *
 * Aucun fournisseur n'est encore branché. Ce module existe quand même, et
 * c'est délibéré : l'avertissement « ta vidéo sera supprimée » doit pouvoir
 * partir le jour où la clé est posée, sans qu'on ait à retoucher la tâche
 * planifiée. En attendant, `configure()` répond false, la tâche n'envoie
 * rien, ne marque rien comme averti, et l'application affiche un bandeau sur
 * les projets concernés.
 *
 * Marquer « averti » sans avoir envoyé serait le pire des deux mondes :
 * l'email ne partirait jamais, et plus rien ne dirait qu'il manque.
 *
 * Resend est retenu parce qu'il figure déjà comme sous-traitant dans la
 * politique de confidentialité (lib/legal.ts). Changer de fournisseur
 * imposerait de modifier ce texte public.
 */

export const BASE_URL = 'https://api.resend.com';

export const configure = () => Boolean(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim());

export type Resultat = { ok: true } | { ok: false; code: 'non_configure' | 'http' | 'reseau'; message: string };

export interface Message {
  to: string;
  subject: string;
  /** Version texte. Pas de HTML : un email de service n'en a pas besoin, et
   *  le texte brut passe tous les filtres. */
  text: string;
}

export async function envoyer(m: Message): Promise<Resultat> {
  const cle = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!cle || !from) {
    return { ok: false, code: 'non_configure', message: 'RESEND_API_KEY ou EMAIL_FROM manquante.' };
  }
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/emails`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${cle}` },
      body: JSON.stringify({ from, to: [m.to], subject: m.subject, text: m.text }),
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    return { ok: false, code: 'reseau', message: (e as Error).message };
  }
  if (!res.ok) {
    return { ok: false, code: 'http', message: `Resend a répondu ${res.status} : ${(await res.text().catch(() => '')).slice(0, 200)}` };
  }
  return { ok: true };
}
