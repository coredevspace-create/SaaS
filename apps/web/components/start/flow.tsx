'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Camera, Compass, Music2, MonitorPlay, Pause, Play, Wand2 } from 'lucide-react';
import {
  PLATFORMS, PLATFORM_LABELS, RENDERED_SETS, SETS, SET_INFO, SET_LABELS,
  TONES, TONE_LABELS, VOICES, DURATIONS_S,
  startAnswersCompleteSchema, type Platform, type StartStep, type Tone,
} from '@storybloc/shared';
import { Button, ArrowIcon } from '@/components/ui/button';
import { creditsFor } from '@/lib/pricing';
import { useStart } from '@/lib/start/store';
import { EVENTS, track } from '@/lib/start/track';
import { cn } from '@/lib/utils';
import { OptionCard, StartFooterNote, StepFrame, VisualCard } from './chrome';

const PLATFORM_ICONS: Record<Platform, React.ReactNode> = {
  // Pictogrammes génériques, jamais les logos officiels des plateformes.
  tiktok: <Music2 className="size-5" aria-hidden />,
  reels: <Camera className="size-5" aria-hidden />,
  shorts: <MonitorPlay className="size-5" aria-hidden />,
  debutant: <Compass className="size-5" aria-hidden />,
};

const TONE_EMOJI: Record<Tone, string> = {
  emouvant: '🥹', drole: '😄', mystere: '🌙', revelation: '😳', lecon_de_vie: '🌱',
};

const IDEA_EXAMPLES = [
  "Un élève invente chaque jour une vie extraordinaire, jusqu'au jour où quelqu'un vérifie.",
  "La dame de la cantine connaît le prénom de tout le monde, sauf le mien.",
  "J'ai trouvé un mot dans mon casier. Il n'était pas pour moi.",
  "Mon voisin de table copiait sur moi. Il a eu une meilleure note.",
];

export function StartFlow({ step }: { step: StartStep }) {
  const router = useRouter();
  const { answers, set, ready } = useStart();
  const go = (s: StartStep) => router.push(`/start?etape=${s}`);
  const pick = (field: string, value: unknown, next?: StartStep) => {
    set({ [field]: value } as never);
    track(EVENTS.optionPicked, { step, field, value: String(value) });
    if (next) setTimeout(() => go(next), 140);
  };

  // Tant que sessionStorage n'a pas été lu, on n'affiche pas d'état : sinon le
  // rendu serveur et le rendu client divergent et React remonte une erreur.
  if (!ready && step !== 'accueil') {
    return <div className="grid min-h-dvh place-items-center text-muted">…</div>;
  }

  switch (step) {
    case 'accueil':
      return <Accueil onStart={() => go('plateforme')} />;

    case 'plateforme':
      return (
        <StepFrame step={step} title="Où veux-tu poster ?" subtitle="On adapte le format et le rythme.">
          <div role="radiogroup" aria-label="Plateforme" className="grid gap-2.5">
            {PLATFORMS.map((p) => (
              <OptionCard
                key={p}
                selected={answers.platform === p}
                onSelect={() => pick('platform', p, 'ton')}
                icon={PLATFORM_ICONS[p]}
                label={PLATFORM_LABELS[p]}
              />
            ))}
          </div>
        </StepFrame>
      );

    case 'ton':
      return (
        <StepFrame step={step} title="Quel genre d'histoire ?" subtitle="C'est le ton que prendra la narration.">
          <div role="radiogroup" aria-label="Ton de l'histoire" className="grid gap-2.5">
            {TONES.map((t) => (
              <OptionCard
                key={t}
                selected={answers.tone === t}
                onSelect={() => pick('tone', t, 'decor')}
                icon={<span className="text-xl" aria-hidden>{TONE_EMOJI[t]}</span>}
                label={TONE_LABELS[t]}
              />
            ))}
          </div>
        </StepFrame>
      );

    case 'decor':
      return (
        <StepFrame step={step} title="Où se passe ton histoire ?" subtitle="Un seul décor est dessiné pour l'instant ; les autres arrivent.">
          <div role="radiogroup" aria-label="Décor" className="grid grid-cols-2 gap-3">
            <VisualCard selected={answers.set === null} onSelect={() => pick('set', null, 'duree')} label="Laisse l'IA choisir">
              <span className="absolute inset-0 grid place-items-center bg-[radial-gradient(120%_90%_at_50%_0%,rgb(var(--raised)),rgb(var(--bg)))]">
                <Wand2 className="size-7 text-muted" aria-hidden />
              </span>
            </VisualCard>
            {SETS.map((s) => {
              const drawn = (RENDERED_SETS as readonly string[]).includes(s);
              return (
                <VisualCard
                  key={s}
                  selected={answers.set === s}
                  onSelect={() => pick('set', s, 'duree')}
                  label={SET_LABELS[s]}
                  disabled={!drawn}
                  soon={!drawn}
                >
                  <span className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_0%,rgb(var(--raised)),rgb(var(--bg)))]" />
                  {drawn && (
                    <Image src="/examples/plan-large.jpg" alt="" fill sizes="50vw" className="object-cover opacity-80" />
                  )}
                </VisualCard>
              );
            })}
          </div>
          <p className="mt-4 text-[12.5px] text-subtle">{SET_INFO.classroom_day.description.split(':')[0]}.</p>
        </StepFrame>
      );

    case 'duree':
      return (
        <StepFrame
          step={step}
          title="Quelle durée ?"
          subtitle="1 crédit vaut 30 secondes de vidéo."
          footer={
            <Button size="cinema" className="w-full" disabled={!answers.durationS} onClick={() => go('voix')}>
              Continuer <ArrowIcon />
            </Button>
          }
        >
          <div role="radiogroup" aria-label="Durée" className="grid gap-2.5">
            {DURATIONS_S.map((d) => (
              <OptionCard
                key={d}
                selected={answers.durationS === d}
                onSelect={() => pick('durationS', d)}
                label={`${d} secondes`}
                hint={`${creditsFor(d)} crédit${creditsFor(d) > 1 ? 's' : ''}`}
              />
            ))}
          </div>
        </StepFrame>
      );

    case 'voix':
      return (
        <StepFrame
          step={step}
          title="Quelle voix ?"
          subtitle="Elle racontera ton histoire à la première personne."
          footer={
            <Button size="cinema" className="w-full" disabled={!answers.voice} onClick={() => go('idee')}>
              Continuer <ArrowIcon />
            </Button>
          }
        >
          <div role="radiogroup" aria-label="Voix" className="grid gap-2.5">
            {VOICES.map((v) => (
              <VoiceOption
                key={v.id}
                id={v.id}
                name={v.name}
                description={v.description}
                selected={answers.voice === v.id}
                onSelect={() => pick('voice', v.id)}
              />
            ))}
          </div>
        </StepFrame>
      );

    case 'idee':
      return <IdeaStep step={step} onNext={() => go('recap')} />;

    case 'recap':
      return <Recap onEdit={go} />;
  }
}

/* ---------- écrans particuliers ---------- */

function Accueil({ onStart }: { onStart: () => void }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-5 py-12 text-center">
      <p className="text-[15px] font-bold tracking-tight">Storybloc</p>
      <h1 className="mt-8 text-[34px] leading-[1.08] font-bold tracking-tight text-balance sm:text-[42px]">
        Transforme ton idée en vidéo animée
      </h1>
      <p className="mx-auto mt-4 max-w-sm text-[15px] text-muted">
        6 questions, puis on prépare ta vidéo.
      </p>
      <Button size="cinema" className="mt-9 w-full" onClick={onStart}>
        Commencer <ArrowIcon />
      </Button>
      <Link href="/connexion" className="mt-5 text-[14px] text-muted underline underline-offset-4 hover:text-fg">
        J'ai déjà un compte
      </Link>
      <div className="mt-8"><StartFooterNote /></div>
    </div>
  );
}

function VoiceOption({ id, name, description, selected, onSelect }: {
  id: string; name: string; description: string; selected: boolean; onSelect: () => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  // Sans extrait déposé dans public/voices/, le bouton se désactive de
  // lui-même au premier échec de lecture, plutôt que de rester muet.
  const [available, setAvailable] = useState(true);

  return (
    <div className={cn('flex items-center gap-3 rounded-xl border p-3.5', selected ? 'border-accent bg-accent/10' : 'border-line bg-surface')}>
      <button
        type="button"
        disabled={!available}
        aria-label={`Écouter un extrait de la voix ${name}`}
        onClick={(e) => {
          e.stopPropagation();
          const a = audio.current;
          if (!a) return;
          if (playing) { a.pause(); setPlaying(false); return; }
          a.play().then(() => setPlaying(true)).catch(() => setAvailable(false));
        }}
        className={cn(
          'grid size-10 shrink-0 place-items-center rounded-full transition-colors',
          available ? 'bg-accent text-on-accent' : 'cursor-not-allowed bg-white/5 text-subtle',
        )}
      >
        {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden fill="currentColor" />}
      </button>
      <button type="button" role="radio" aria-checked={selected} onClick={onSelect} className="min-w-0 flex-1 text-left">
        <span className="block text-[15px] font-semibold">{name}</span>
        <span className="mt-0.5 block text-[13px] text-muted">
          {available ? description : `${description} · extrait bientôt disponible`}
        </span>
      </button>
      <span aria-hidden className={cn('size-5 shrink-0 rounded-full border-2', selected ? 'border-accent bg-accent' : 'border-white/25')} />
      <audio ref={audio} src={`/voices/${id}.mp3`} preload="none" onEnded={() => setPlaying(false)} />
    </div>
  );
}

function IdeaStep({ step, onNext }: { step: StartStep; onNext: () => void }) {
  const { answers, set } = useStart();
  const mode = answers.mode ?? 'idea';
  const value = mode === 'idea' ? (answers.idea ?? '') : (answers.script ?? '');
  const min = mode === 'idea' ? 10 : 40;
  const max = mode === 'idea' ? 600 : 4000;

  return (
    <StepFrame
      step={step}
      title="Raconte ton idée"
      subtitle={mode === 'idea' ? '1 à 3 phrases : ce qui se passe, et comment ça finit.' : 'Colle ton script tel quel, on le découpe en scènes.'}
      footer={
        <>
          <Button size="cinema" className="w-full" disabled={value.trim().length < min} onClick={onNext}>
            Continuer <ArrowIcon />
          </Button>
          <StartFooterNote />
        </>
      }
    >
      <textarea
        value={value}
        onChange={(e) => set(mode === 'idea' ? { mode, idea: e.target.value.slice(0, max) } : { mode, script: e.target.value.slice(0, max) })}
        rows={mode === 'idea' ? 5 : 10}
        placeholder={mode === 'idea' ? IDEA_EXAMPLES[0] : 'Colle ici ton script complet…'}
        aria-label={mode === 'idea' ? 'Ton idée' : 'Ton script'}
        className="w-full resize-none rounded-xl border border-line bg-surface p-4 text-[15px] leading-relaxed outline-none placeholder:text-subtle focus:border-accent"
      />
      <p className="mt-1.5 text-right text-[12px] text-subtle tabular-nums">{value.length} / {max}</p>

      {mode === 'idea' && (
        <>
          <p className="mt-5 text-[13px] font-semibold text-muted">Besoin d'inspiration ?</p>
          <div className="mt-2 grid gap-2">
            {IDEA_EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => set({ mode: 'idea', idea: ex })}
                className="rounded-lg border border-line bg-surface px-3.5 py-2.5 text-left text-[13.5px] text-muted transition-colors hover:border-line-strong hover:text-fg"
              >
                {ex}
              </button>
            ))}
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() => set({ mode: mode === 'idea' ? 'script' : 'idea' })}
        className="mt-5 text-[14px] text-muted underline underline-offset-4 hover:text-fg"
      >
        {mode === 'idea' ? "J'ai déjà mon script" : "Finalement, j'écris une idée"}
      </button>
    </StepFrame>
  );
}

function Recap({ onEdit }: { onEdit: (s: StartStep) => void }) {
  const router = useRouter();
  const { answers } = useStart();
  const ok = startAnswersCompleteSchema.safeParse(answers).success;
  const cost = answers.durationS ? creditsFor(answers.durationS) : 0;
  const voice = VOICES.find((v) => v.id === answers.voice);

  const rows: { step: StartStep; label: string; value: string }[] = [
    { step: 'plateforme', label: 'Plateforme', value: answers.platform ? PLATFORM_LABELS[answers.platform] : '—' },
    { step: 'ton', label: 'Ton', value: answers.tone ? TONE_LABELS[answers.tone] : '—' },
    { step: 'decor', label: 'Décor', value: answers.set === null ? "Laisse l'IA choisir" : answers.set ? SET_LABELS[answers.set as keyof typeof SET_LABELS] : '—' },
    { step: 'duree', label: 'Durée', value: answers.durationS ? `${answers.durationS} s` : '—' },
    { step: 'voix', label: 'Voix', value: voice?.name ?? '—' },
    { step: 'idee', label: answers.mode === 'script' ? 'Script' : 'Idée', value: (answers.mode === 'script' ? answers.script : answers.idea)?.slice(0, 60) ?? '—' },
  ];

  return (
    <StepFrame
      step="recap"
      title="Ton histoire est prête à être générée"
      subtitle="Tu pourras tout corriger dans le storyboard avant le rendu."
      footer={
        <>
          <Button size="cinema" className="w-full" disabled={!ok} onClick={() => router.push('/start/offre')}>
            Générer ma vidéo <ArrowIcon />
          </Button>
          {!ok && <p className="mt-2 text-center text-[12.5px] text-subtle">Il manque une réponse : touche une ligne pour la compléter.</p>}
        </>
      }
    >
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
        {rows.map((r) => (
          <li key={r.step}>
            <button type="button" onClick={() => onEdit(r.step)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-raised">
              <span className="w-24 shrink-0 text-[13px] text-muted">{r.label}</span>
              <span className={cn('min-w-0 flex-1 truncate text-[14.5px]', r.value === '—' ? 'text-subtle' : 'font-medium')}>{r.value}</span>
              <span aria-hidden className="text-[13px] text-accent-ink">Modifier</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[14px] text-muted">
        Coût du rendu : <span className="font-semibold text-fg">{cost} crédit{cost > 1 ? 's' : ''}</span>
      </p>
    </StepFrame>
  );
}
