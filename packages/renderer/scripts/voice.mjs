/**
 * Étape 3 du pipeline, version ElevenLabs : voix + timings mot à mot EN UN APPEL.
 *
 * À comparer avec le cahier des charges, qui prévoit TTS OpenAI puis
 * re-transcription `whisper-1` puis réalignement sur le texte d'origine.
 * Ici `alignment` porte déjà les bornes de CHAQUE CARACTÈRE DU TEXTE SOURCE :
 * l'orthographe est exacte par construction, il n'y a rien à réaligner.
 *
 * Nuance importante : on lit `alignment` (texte d'origine) et NON
 * `normalized_alignment` (texte normalisé pour la prononciation, où « 2027 »
 * devient « deux mille vingt-sept »). C'est précisément l'écueil que la
 * re-transcription Whisper nous imposerait de gérer à la main.
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_AUDIO = join(HERE, '../../assets/audio');
const OUT_SRC = join(HERE, '../src/demo');

const VOICE = 'N6vE6dp4ouYqQlMCBL5j'; // Guillaume, Storytelling Naturel
const TEXT =
  "Lundi, Mathis a dit qu'il avait un cheval. " +
  "Mardi, en anglais, il gagnait un concours d'équitation. " +
  "Jeudi, plus personne ne le croyait.";

/** Bornes par caractère → bornes par mot. 20 lignes, aucun modèle d'IA. */
function charsToWords(alignment) {
  const { characters, character_start_times_seconds: st, character_end_times_seconds: en } = alignment;
  const words = [];
  let cur = null;
  for (let i = 0; i < characters.length; i++) {
    const ch = characters[i];
    if (/\s/.test(ch)) {
      if (cur) { words.push(cur); cur = null; }
      continue;
    }
    if (!cur) cur = { text: '', startMs: Math.round(st[i] * 1000), endMs: 0 };
    cur.text += ch;
    cur.endMs = Math.round(en[i] * 1000);
  }
  if (cur) words.push(cur);
  // La ponctuation collée reste dans le mot : c'est ce qu'on veut afficher.
  return words;
}

async function synth(modelId) {
  const t0 = Date.now();
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: TEXT,
        model_id: modelId,
        voice_settings: { stability: 0.45, similarity_boost: 0.75, style: 0.25 },
      }),
    },
  );
  if (!res.ok) throw new Error(`${modelId}: HTTP ${res.status} ${await res.text()}`);
  const json = await res.json();
  const ms = Date.now() - t0;

  const audio = Buffer.from(json.audio_base64, 'base64');
  writeFileSync(join(OUT_AUDIO, `narration.${modelId}.mp3`), audio);

  const words = charsToWords(json.alignment);
  const durMs = words.length ? words[words.length - 1].endMs : 0;

  return { modelId, ms, bytes: audio.length, words, durMs, chars: TEXT.length };
}

const models = ['eleven_multilingual_v2', 'eleven_flash_v2_5'];
const results = [];
for (const m of models) {
  try {
    const r = await synth(m);
    results.push(r);
    console.log(
      `${m.padEnd(24)} latence ${String(r.ms).padStart(5)} ms · audio ${(r.bytes / 1024).toFixed(0)} Ko · ` +
      `durée ${(r.durMs / 1000).toFixed(2)} s · ${r.words.length} mots`,
    );
  } catch (e) {
    console.error(`${m}: ${e.message}`);
  }
}

// On garde multilingual_v2 comme référence qualité pour la timeline de démo.
const chosen = results.find((r) => r.modelId === 'eleven_multilingual_v2') ?? results[0];
if (!chosen) process.exit(1);

writeFileSync(
  join(OUT_SRC, 'words.json'),
  JSON.stringify({ text: TEXT, model: chosen.modelId, durMs: chosen.durMs, words: chosen.words }, null, 2),
);

console.log('\n--- 12 premiers mots horodatés ---');
for (const w of chosen.words.slice(0, 12)) {
  console.log(`${String(w.startMs).padStart(5)} → ${String(w.endMs).padStart(5)} ms  ${w.text}`);
}
console.log(`\nDurée narration : ${(chosen.durMs / 1000).toFixed(2)} s · ${TEXT.length} caractères facturés`);

// Écart de timing entre les deux modèles : indique à quel point la timeline
// dépend du modèle choisi (si on change de modèle, il faut re-rendre).
if (results.length === 2) {
  const [a, b] = results;
  const n = Math.min(a.words.length, b.words.length);
  let max = 0;
  for (let i = 0; i < n; i++) max = Math.max(max, Math.abs(a.words[i].startMs - b.words[i].startMs));
  console.log(`Écart max de timing multilingual_v2 vs flash_v2_5 : ${max} ms sur ${n} mots`);
}
