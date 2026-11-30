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
  /** « Guillaume, Storytelling Naturel », retenue au spike. */
  voiceId: env('STORYBLOC_VOICE_ID', 'N6vE6dp4ouYqQlMCBL5j'),
  baseUrl: env('ELEVENLABS_BASE_URL', 'https://api.elevenlabs.io'),
};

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

export async function synthesize(text: string, opts: { fetch?: typeof fetch } = {}): Promise<Narration> {
  const f = opts.fetch ?? fetch;
  const { model, voiceId, baseUrl } = voiceConfig;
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
  if (!res.ok) throw new Error(`ElevenLabs ${model} : HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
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
