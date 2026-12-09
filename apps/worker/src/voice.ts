import type { Word } from '@storybloc/shared';

/**
 * Étape 3 : voix + timings mot à mot, en UN appel ElevenLabs.
 *
 * Choix du spike (docs/spike-voix.md) à la place de « TTS OpenAI puis
 * re-transcription whisper-1 » du §6 : la réponse `with-timestamps` porte les
 * bornes de chaque caractère DU TEXTE SOURCE, donc l'orthographe affichée dans
 * les sous-titres est exacte par construction et il n'y a rien à réaligner.
 */

const env = (k: string, d: string) => process.env[k]?.trim() || d;

export const voiceConfig = {
  model: env('STORYBLOC_VOICE_MODEL', 'eleven_multilingual_v2'),
  /**
   * Voix de SECOURS seulement. La voix d'un rendu est celle que l'utilisateur
   * a choisie (`projects.voice`, catalogue administré dans /admin/voix) et
   * elle est passée à `synthesize`. Cette valeur ne sert que lorsqu'aucune
   * n'est transmise : la ligne de commande du spike, et rien d'autre.
   */
  voiceId: env('STORYBLOC_VOICE_ID', 'N6vE6dp4ouYqQlMCBL5j'),
  baseUrl: env('ELEVENLABS_BASE_URL', 'https://api.elevenlabs.io'),
};

/**
 * Un échec d'ElevenLabs, traduit.
 *
 * `final` dit s'il est inutile de réessayer : une voix supprimée du compte ou
 * un quota épuisé ne se répareront pas tout seuls, et rejouer la tâche trois
 * fois ne fait que retarder le message. Un 429 ou un 5xx, au contraire, est
 * passager. Le `message` est lu par l'utilisateur dans l'écran de génération :
 * il dit ce qui s'est passé et ce qu'il peut faire.
 */
export class VoiceError extends Error {
  /* Champs déclarés puis affectés : le worker tourne sous
     `node --experimental-strip-types`, qui refuse les propriétés de
     constructeur (`constructor(readonly x)`). */
  final: boolean;
  detail: string;
  constructor(message: string, final: boolean, detail: string) {
    super(message);
    this.name = 'VoiceError';
    this.final = final;
    this.detail = detail;
  }
}

function traduire(status: number, corps: string): VoiceError {
  const extrait = corps.slice(0, 300);
  if (status === 401 || status === 403) {
    return new VoiceError('La synthèse vocale est mal configurée de notre côté. Réessaie plus tard.', true, extrait);
  }
  /* Identifiant inconnu : relevé le 2026-12-08, ElevenLabs répond 400 avec
     `voice_not_found` dans le corps, pas 404. */
  if (status === 404 || /voice_not_found|not_found/i.test(extrait)) {
    return new VoiceError('Cette voix n’est plus disponible. Choisis-en une autre dans la vidéo, puis relance.', true, extrait);
  }
  if (status === 402 || /quota/i.test(extrait)) {
    return new VoiceError('Notre réserve de synthèse vocale est épuisée. On la recharge, réessaie un peu plus tard.', true, extrait);
  }
  if (status === 429) {
    return new VoiceError('Trop de voix générées en même temps. On réessaie dans un instant.', false, extrait);
  }
  return new VoiceError(`La voix n’a pas pu être générée (HTTP ${status}).`, status < 500, extrait);
}

interface Alignment {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
}

/** Bornes par caractère → bornes par mot. La ponctuation collée reste dans le mot. */
export function charsToWords(a: Alignment): Word[] {
  const words: Word[] = [];
  let cur: Word | null = null;
  a.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) {
      if (cur) words.push(cur);
      cur = null;
      return;
    }
    if (!cur) cur = { text: '', startMs: Math.round(a.character_start_times_seconds[i]! * 1000), endMs: 0 };
    cur.text += ch;
    cur.endMs = Math.round(a.character_end_times_seconds[i]! * 1000);
  });
  if (cur) words.push(cur);
  return words;
}

export interface Narration {
  audio: Buffer;
  words: Word[];
  model: string;
  voiceId: string;
  /** Unité de facturation ElevenLabs, pour `api_usage`. */
  characters: number;
  durationMs: number;
}

export async function synthesize(text: string, opts: { fetch?: typeof fetch; voiceId?: string } = {}): Promise<Narration> {
  const f = opts.fetch ?? fetch;
  const { model, baseUrl } = voiceConfig;
  const voiceId = opts.voiceId?.trim() || voiceConfig.voiceId;
  const res = await f(`${baseUrl}/v1/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    // En production la clé vient de l'environnement ; en session cloud, un proxy l'injecte.
    headers: { 'Content-Type': 'application/json', ...(process.env.ELEVENLABS_API_KEY ? { 'xi-api-key': process.env.ELEVENLABS_API_KEY } : {}) },
    body: JSON.stringify({
      text,
      model_id: model,
      voice_settings: { stability: 0.45, similarity_boost: 0.75, style: 0.25 },
    }),
  });
  if (!res.ok) throw traduire(res.status, await res.text().catch(() => ''));
  const json = (await res.json()) as { audio_base64: string; alignment: Alignment };
  const words = charsToWords(json.alignment);
  return {
    audio: Buffer.from(json.audio_base64, 'base64'),
    words,
    model,
    voiceId,
    characters: text.length,
    durationMs: words.at(-1)?.endMs ?? 0,
  };
}
