'use server';

import { newProjectSchema } from '@storybloc/shared';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode } from '@/lib/supabase/env';
import { voixActive } from '@/lib/data/voices';
import { decorActif } from '@/lib/catalogue/decors';

export type CreateResult = { ok: true; id: string } | { ok: false; message: string };

/**
 * Crée le projet en brouillon. Écriture autorisée par la RLS (projects_own) :
 * pas besoin du rôle service. Le lancement du pipeline est un appel séparé
 * (POST /api/projects/[id]/storyboard).
 *
 * La qualité max est enregistrée sur le projet : c'est elle que
 * `credits_for_project` facture au rendu. Un script fourni et les personnages
 * récurrents sont transmis au lancement du pipeline (payload de la tâche).
 */
export async function createProject(input: unknown): Promise<CreateResult> {
  const parsed = newProjectSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'formulaire invalide' };
  const v = parsed.data;

  /* La voix n'est plus un `z.enum` : le catalogue vit en base, administrable
     sans déploiement. C'est donc ICI qu'on vérifie qu'elle existe et qu'elle
     est active — un schéma Zod ne lit pas la base, et la liste envoyée par le
     navigateur n'engage personne. */
  if (!(await voixActive(v.voice))) {
    return { ok: false, message: 'Cette voix n’est plus disponible. Choisis-en une autre.' };
  }

  /* Le décor, relu EN BASE. Ce que rend le moteur vient de la fiche, pas du
     champ `set` que le navigateur a posté : deux valeurs voyagent, une seule
     fait autorité. Sans fiche choisie (parcours /start, ancien écran), on
     retombe sur `set`, déjà borné par le schéma à RENDERED_SETS. */
  const fiche = v.decorId ? await decorActif(v.decorId) : null;
  if (v.decorId && !fiche) {
    return { ok: false, message: 'Ce décor n’est plus disponible. Choisis-en un autre.' };
  }
  const setMoteur = fiche?.set ?? v.set;

  // Aperçu : aucune écriture, on enchaîne sur un brouillon d'exemple.
  if (isFixtureMode()) return { ok: true, id: 'p-voisin' };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return { ok: false, message: 'Ta session a expiré, reconnecte-toi.' };

  const idea = v.mode === 'idea' ? v.idea : (v.script ?? '').split(/(?<=[.!?…])\s+/)[0]!.slice(0, 600);
  const { data, error } = await supabase
    .from('projects')
    .insert({
      user_id: uid,
      idea,
      duration_s: v.durationS,
      tone: v.tone,
      voice: v.voice,
      set_default: setMoteur,
      set_catalog_id: fiche?.id ?? null,
      caption_style: v.captionStyle,
      quality: v.quality,
      status: 'draft',
    })
    .select('id')
    .single();
  if (error || !data) return { ok: false, message: 'La vidéo n’a pas pu être créée. Réessaie.' };
  return { ok: true, id: data.id };
}
