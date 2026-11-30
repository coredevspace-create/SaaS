'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { characterStyleSchema } from '@storybloc/shared';
import { getViewer } from '@/lib/data/viewer';
import { CHARACTER_LIMIT } from '@/lib/pricing';
import { createClient } from '@/lib/supabase/server';
import { isFixtureMode } from '@/lib/supabase/env';
import { fr, t } from '@/messages/fr';

export type CharacterResult = { ok: true; fixture?: boolean } | { ok: false; message: string };

const input = z.object({ id: z.uuid().nullable(), style: characterStyleSchema });

/**
 * Crée ou modifie un personnage récurrent. Validation par le schéma PARTAGÉ
 * (le même que le moteur de rendu lit) ; écriture limitée par la RLS
 * (characters_own) ; plafond par offre vérifié ici, la base ne l'impose pas.
 */
export async function saveCharacter(raw: unknown): Promise<CharacterResult> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? fr.characters.error };
  const { id, style } = parsed.data;
  if (isFixtureMode()) return { ok: true, fixture: true };

  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: fr.app.errorText };
  const supabase = await createClient();
  const row = {
    name: style.name,
    skin: style.skin,
    hair: style.hair,
    hair_color: style.hairColor,
    outfit_color: style.outfitColor,
    glasses: style.glasses,
  };

  if (id) {
    const { error } = await supabase.from('characters').update(row).eq('id', id);
    if (error) return { ok: false, message: error.code === '23505' ? fr.characters.duplicate : fr.characters.error };
  } else {
    const limit = CHARACTER_LIMIT[viewer.plan];
    const { count } = await supabase.from('characters').select('id', { count: 'exact', head: true });
    if ((count ?? 0) >= limit) return { ok: false, message: t(fr.characters.limitReached, { n: limit }) };
    const { error } = await supabase.from('characters').insert({ ...row, user_id: viewer.id });
    // 23505 : contrainte unique (user_id, name).
    if (error) return { ok: false, message: error.code === '23505' ? fr.characters.duplicate : fr.characters.error };
  }
  revalidatePath('/app/personnages');
  return { ok: true };
}

export async function deleteCharacter(id: string): Promise<CharacterResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, message: fr.characters.error };
  if (isFixtureMode()) return { ok: true, fixture: true };
  const supabase = await createClient();
  const { error } = await supabase.from('characters').delete().eq('id', id);
  if (error) return { ok: false, message: fr.characters.error };
  revalidatePath('/app/personnages');
  return { ok: true };
}
