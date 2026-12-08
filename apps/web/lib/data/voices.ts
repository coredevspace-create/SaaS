import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isFixtureMode, SUPABASE_URL } from '@/lib/supabase/env';
import type { VoiceRow } from '@/lib/supabase/types';
import { type Voix, type VoixAdministree } from '@/lib/voices/types';

export type { Voix, VoixAdministree } from '@/lib/voices/types';

/**
 * Les voix, lues en base.
 *
 * Le catalogue était jusqu'ici une constante du code (packages/shared). Il est
 * maintenant une donnée : ajouter une voix est un geste d'administration, pas
 * un déploiement.
 *
 * Toutes les fonctions de ce module rendent le MÊME type, `Voix`, qu'elles
 * lisent la base ou les données d'aperçu. L'interface n'a donc jamais à savoir
 * d'où vient la liste.
 */


/** Le bucket des échantillons est PUBLIC (voir la migration) : pas d'URL signée. */
export function urlExtrait(samplePath: string | null): string | null {
  if (!samplePath) return null;
  if (/^https?:\/\//.test(samplePath) || samplePath.startsWith('/')) return samplePath;
  if (!SUPABASE_URL) return null;
  const [bucket, ...reste] = samplePath.split('/');
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${reste.map(encodeURIComponent).join('/')}`;
}

const enVoix = (r: VoiceRow): Voix => ({
  id: r.elevenlabs_id,
  nom: r.name,
  genre: r.gender,
  age: r.age_bracket,
  description: r.description,
  langue: r.language,
  extrait: urlExtrait(r.sample_path),
  active: r.active,
  position: r.position,
});

/**
 * Les voix d'aperçu (STORYBLOC_FIXTURES=1).
 *
 * C'EST LA SEULE LISTE ÉCRITE EN DUR QUI RESTE, et elle ne sert qu'au mode
 * aperçu, celui qui affiche déjà un bandeau « données d'exemple ». La voix
 * Guillaume y figure parce qu'elle est réellement branchée dans le pipeline
 * depuis le spike ; les deux autres sont marquées comme ce qu'elles sont, des
 * exemples, et n'ont pas d'extrait à écouter — on ne fabrique pas un faux
 * fichier audio pour faire joli.
 */
const APERCU: Voix[] = [
  {
    id: 'N6vE6dp4ouYqQlMCBL5j',
    nom: 'Guillaume',
    genre: 'homme',
    age: 'jeune',
    description: 'Narration posée, ton intime',
    langue: 'fr',
    extrait: '/voices/guillaume.mp3',
    active: true,
    position: 0,
  },
  /* Les suivantes portent « exemple » dans leur nom et n'ont PAS d'extrait :
     le bouton d'écoute s'affiche barré, ce qui est la vérité. Elles existent
     pour que l'aperçu montre les filtres et les états réels de l'écran, pas
     pour faire croire à un catalogue fourni. */
  { id: 'apercu-femme-jeune', nom: 'Voix d’exemple (jeune femme)', genre: 'femme', age: 'jeune', description: 'Exemple d’aperçu : aucune voix réelle derrière', langue: 'fr', extrait: null, active: true, position: 1 },
  { id: 'apercu-femme-adulte', nom: 'Voix d’exemple (femme)', genre: 'femme', age: 'adulte', description: 'Exemple d’aperçu : aucune voix réelle derrière', langue: 'fr', extrait: null, active: true, position: 2 },
  { id: 'apercu-homme-adulte', nom: 'Voix d’exemple (homme)', genre: 'homme', age: 'adulte', description: 'Exemple d’aperçu : aucune voix réelle derrière', langue: 'fr', extrait: null, active: true, position: 3 },
  { id: 'apercu-homme-age', nom: 'Voix d’exemple (conteur)', genre: 'homme', age: 'age', description: 'Exemple d’aperçu : aucune voix réelle derrière', langue: 'fr', extrait: null, active: true, position: 4 },
  { id: 'apercu-neutre-adulte', nom: 'Voix d’exemple (neutre)', genre: 'neutre', age: 'adulte', description: 'Exemple d’aperçu : aucune voix réelle derrière', langue: 'fr', extrait: null, active: false, position: 5 },
];

/**
 * Les voix proposées à un créateur : uniquement les ACTIVES, dans l'ordre
 * voulu par l'administration.
 *
 * Si la base est injoignable, on rend une liste VIDE plutôt que de retomber
 * sur une voix écrite en dur. L'appelant affiche alors « aucune voix
 * disponible », ce qui est vrai, au lieu de proposer un choix qui échouerait
 * au moment du rendu.
 */
export async function listerVoix(): Promise<Voix[]> {
  if (isFixtureMode()) return APERCU.filter((v) => v.active);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('voices')
    .select('*')
    .eq('active', true)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return data.map(enVoix);
}

/**
 * Toutes les voix, actives ou non, pour l'administration — avec l'uuid de la
 * ligne et l'état de l'échantillon, dont le créateur n'a que faire.
 *
 * Passe par le client de service : la politique de lecture publique ne montre
 * que les actives, et l'admin doit voir ce qu'il a désactivé.
 */
export async function listerPourAdmin(): Promise<VoixAdministree[]> {
  if (isFixtureMode()) {
    return APERCU.map((v) => ({ ...v, rowId: `apercu-${v.id}`, genereLe: null, modele: null }));
  }
  const admin = createAdminClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from('voices')
    .select('*')
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return data.map((r) => ({ ...enVoix(r), rowId: r.id, genereLe: r.sample_at, modele: r.sample_model }));
}

/**
 * Une voix par son identifiant ElevenLabs, active ou non.
 *
 * Sert à afficher la voix d'un projet ancien : si elle a quitté le catalogue,
 * on veut quand même pouvoir écrire son nom plutôt qu'un identifiant brut.
 */
export async function trouverVoix(id: string): Promise<Voix | null> {
  if (isFixtureMode()) return APERCU.find((v) => v.id === id) ?? null;
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.from('voices').select('*').eq('elevenlabs_id', id).maybeSingle();
  return data ? enVoix(data) : null;
}

/**
 * La voix est-elle choisissable aujourd'hui ?
 *
 * Appelée à la CRÉATION d'un projet, côté serveur. Masquer une voix dans la
 * liste ne protège rien : la vérification est ici.
 */
export async function voixActive(id: string): Promise<boolean> {
  if (isFixtureMode()) return APERCU.some((v) => v.id === id && v.active);
  const supabase = await createClient();
  const { data } = await supabase.from('voices').select('elevenlabs_id').eq('elevenlabs_id', id).eq('active', true).maybeSingle();
  return Boolean(data);
}
