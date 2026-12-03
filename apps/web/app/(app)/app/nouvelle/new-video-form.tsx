'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Clock, Coins, Pause, Play, Sparkles, Wand2 } from 'lucide-react';
import {
  CAPTION_STYLES,
  CAPTION_STYLE_INFO,
  DURATIONS_S,
  RENDERED_SETS,
  SET_INFO,
  TONES,
  TONE_LABELS,
  VOICES,
  newProjectSchema,
  type NewProject,
  type RenderConfig,
} from '@storybloc/shared';
import { ChoiceCard } from '@/components/app/choice-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FieldError, FieldHint, Label, Textarea } from '@/components/ui/input';
import { Pills } from '@/components/ui/pills';
import { creditsFor } from '@/lib/pricing';
import { estimateRender, type RatioStats } from '@/lib/estimate';
import type { CharacterRow } from '@/lib/supabase/types';
import { fr, t } from '@/messages/fr';
import { cn } from '@/lib/utils';
import { createProject } from './actions';

/** Vignettes des décors : images d'un vrai rendu. */
const SET_THUMBS: Record<string, string> = { classroom_day: '/examples/large.jpg' };
const SET_NAMES: Record<string, string> = { classroom_day: 'Salle de classe' };
const VOICE_SAMPLES: Record<string, string> = { N6vE6dp4ouYqQlMCBL5j: '/voices/guillaume.mp3' };

function Fieldset({ legend, hint, children, className }: { legend: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <fieldset className={cn('space-y-3', className)}>
      <legend className="text-sm font-semibold">{legend}</legend>
      {hint && <FieldHint className="-mt-1">{hint}</FieldHint>}
      {children}
    </fieldset>
  );
}

/** Aperçu visuel d'un style de sous-titres, fidèle à Captions.tsx. */
function CaptionPreview({ style }: { style: (typeof CAPTION_STYLES)[number] }) {
  return (
    <div className="relative aspect-[9/16] w-full overflow-hidden rounded-t-2xl bg-surface">
      <Image src="/examples/ecran-reve.jpg" alt="" fill sizes="160px" className="object-cover opacity-90" />
      {style === 'reference' ? (
        <span className="absolute inset-x-0 top-[57%] text-center text-[15px] font-extrabold text-white [paint-order:stroke] [-webkit-text-stroke:3px_#000] [text-shadow:0_2px_4px_rgb(0_0_0/0.45)]">
          cheval
        </span>
      ) : (
        <span className="absolute inset-x-0 bottom-[14%] text-center text-[13px] font-black tracking-tight text-white uppercase [paint-order:stroke] [-webkit-text-stroke:4px_#000]">
          un <span className="text-[#ffd400]">cheval</span> blanc
        </span>
      )}
    </div>
  );
}

function VoiceCard({ voice, inputProps }: { voice: (typeof VOICES)[number]; inputProps: React.ComponentProps<'input'> }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const c = fr.create;
  const toggle = (e: React.MouseEvent) => {
    e.preventDefault(); // ne pas cocher la carte en cliquant sur lecture
    const a = audio.current;
    if (!a) return;
    if (a.paused) a.play().then(() => setPlaying(true)).catch(() => {});
    else a.pause();
  };
  return (
    <ChoiceCard inputProps={inputProps} className="flex items-center gap-3 p-3.5">
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? c.stop : t(c.listen, { name: voice.name })}
        className="relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent shadow-accent"
      >
        {playing ? <Pause aria-hidden className="size-4" /> : <Play aria-hidden className="size-4 translate-x-px" fill="currentColor" />}
      </button>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold">{voice.name}</span>
        <span className="block text-[13px] text-muted">{voice.description}</span>
      </span>
      <audio ref={audio} src={VOICE_SAMPLES[voice.id]} preload="none" onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    </ChoiceCard>
  );
}

export function NewVideoForm({
  balance,
  ratios = null,
  renderConfig,
  plan,
  characters,
  defaultIdea = '',
}: {
  balance: number;
  ratios?: RatioStats | null;
  renderConfig?: RenderConfig;
  plan: string;
  characters: CharacterRow[];
  /** « Faire une variante » : l'idée d'une vidéo existante. */
  defaultIdea?: string;
}) {
  const c = fr.create;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const isPro = plan === 'pro';

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<NewProject>({
    resolver: zodResolver(newProjectSchema),
    defaultValues: {
      mode: 'idea',
      idea: defaultIdea,
      script: '',
      durationS: 60,
      tone: 'drole',
      voice: VOICES[0].id,
      set: null,
      captionStyle: 'reference',
      quality: false,
      characterIds: [],
    },
  });

  const [mode, idea, durationS, quality, set, voice, captionStyle, characterIds] = useWatch({
    control,
    name: ['mode', 'idea', 'durationS', 'quality', 'set', 'voice', 'captionStyle', 'characterIds'],
  });
  const cost = creditsFor(durationS, quality);
  // Jamais une durée en dur : elle vient de l'historique réel dès qu'il existe,
  // et d'un modèle volontairement pessimiste en attendant.
  const eta = estimateRender(durationS, ratios, renderConfig);
  const missing = Math.max(0, cost - balance);

  // Le mode qualité max est réservé au Pro : on le décoche si l'offre ne le permet pas.
  useEffect(() => {
    if (!isPro && quality) setValue('quality', false);
  }, [isPro, quality, setValue]);

  const submit = handleSubmit((values) =>
    start(async () => {
      setServerError(null);
      const res = await createProject(values);
      if (!res.ok) {
        setServerError(res.message);
        return;
      }
      // Les paramètres de lancement sans colonne en base (qualité, script,
      // personnages) suivent jusqu'à l'écran de génération qui appelle le pipeline.
      try {
        sessionStorage.setItem(`sb-launch-${res.id}`, JSON.stringify({ quality: values.quality, script: values.mode === 'script' ? values.script : undefined, characterIds: values.characterIds }));
      } catch {}
      router.push(`/app/projets/${res.id}/generation`);
    }),
  );

  return (
    <form onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:items-start">
      <div className="min-w-0 space-y-8">
        {/* Idée / script */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor={mode === 'idea' ? 'idea' : 'script'}>{mode === 'idea' ? c.idea : c.script}</Label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-fg/80">
              <input
                type="checkbox"
                className="size-4 accent-[rgb(var(--accent))]"
                checked={mode === 'script'}
                onChange={(e) => setValue('mode', e.target.checked ? 'script' : 'idea', { shouldValidate: false })}
              />
              {c.scriptToggle}
            </label>
          </div>
          {mode === 'idea' ? (
            <>
              <Textarea id="idea" rows={3} placeholder={c.ideaPlaceholder} aria-invalid={errors.idea ? true : undefined} aria-describedby="idea-hint" {...register('idea')} />
              <div id="idea-hint" className="flex justify-between gap-3">
                {errors.idea ? <FieldError>{errors.idea.message}</FieldError> : <FieldHint>{c.ideaHint}</FieldHint>}
                <span className={cn('text-[12.5px] tabular-nums', (idea?.length ?? 0) > 600 ? 'text-accent-ink' : 'text-subtle')} aria-live="polite">
                  {idea?.length ?? 0}/600
                </span>
              </div>
            </>
          ) : (
            <>
              <Textarea id="script" rows={8} placeholder={c.scriptPlaceholder} aria-invalid={errors.script ? true : undefined} aria-describedby="script-hint" {...register('script')} />
              <div id="script-hint">{errors.script ? <FieldError>{errors.script.message}</FieldError> : <FieldHint>{c.scriptHint}</FieldHint>}</div>
            </>
          )}
        </section>

        <div className="grid gap-8 sm:grid-cols-2">
          <Fieldset legend={c.duration}>
            <Controller
              control={control}
              name="durationS"
              render={({ field }) => (
                <Pills
                  label={c.duration}
                  value={String(field.value)}
                  onChange={(v) => field.onChange(Number(v))}
                  options={DURATIONS_S.map((d) => ({ value: String(d), label: `${d} s` }))}
                />
              )}
            />
          </Fieldset>
          <Fieldset legend={c.tone}>
            <Controller
              control={control}
              name="tone"
              render={({ field }) => (
                <Pills label={c.tone} size="sm" wrap value={field.value} onChange={field.onChange} options={TONES.map((t) => ({ value: t, label: TONE_LABELS[t] }))} />
              )}
            />
          </Fieldset>
        </div>

        <Fieldset legend={c.voice} hint={c.voiceMore}>
          <div className="grid gap-3 sm:grid-cols-2">
            {VOICES.map((v) => (
              <VoiceCard key={v.id} voice={v} inputProps={{ ...register('voice'), value: v.id, checked: voice === v.id, onChange: () => setValue('voice', v.id) }} />
            ))}
          </div>
        </Fieldset>

        <Fieldset legend={c.set} hint={c.setMore}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <ChoiceCard inputProps={{ name: 'set', value: '', checked: set === null, onChange: () => setValue('set', null) }} className="overflow-hidden">
              <span className="flex aspect-[4/5] items-center justify-center bg-[linear-gradient(160deg,rgb(var(--brand-from)/0.15),rgb(var(--brand-to)/0.15))] text-accent-ink">
                <Wand2 aria-hidden className="size-7" />
              </span>
              <span className="block px-3 py-2.5">
                <span className="block text-sm font-semibold">{c.setAuto}</span>
                <span className="block text-xs text-muted">{c.setAutoHint}</span>
              </span>
            </ChoiceCard>
            {RENDERED_SETS.map((s) => (
              <ChoiceCard key={s} inputProps={{ name: 'set', value: s, checked: set === s, onChange: () => setValue('set', s) }} className="overflow-hidden">
                <span className="relative block aspect-[4/5]">
                  <Image src={SET_THUMBS[s] ?? '/examples/large.jpg'} alt="" fill sizes="200px" className="object-cover" />
                </span>
                <span className="block px-3 py-2.5">
                  <span className="block text-sm font-semibold">{SET_NAMES[s] ?? s}</span>
                  <span className="line-clamp-1 block text-xs text-muted">{SET_INFO[s].description.split(':')[0]}</span>
                </span>
              </ChoiceCard>
            ))}
          </div>
        </Fieldset>

        <Fieldset legend={c.captions}>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {CAPTION_STYLES.map((s) => (
              <ChoiceCard key={s} inputProps={{ name: 'captionStyle', value: s, checked: captionStyle === s, onChange: () => setValue('captionStyle', s) }} className="overflow-hidden">
                <CaptionPreview style={s} />
                <span className="block px-3 py-2.5">
                  <span className="block text-sm font-semibold">{CAPTION_STYLE_INFO[s].label}</span>
                  <span className="block text-xs text-muted">{CAPTION_STYLE_INFO[s].description}</span>
                </span>
              </ChoiceCard>
            ))}
          </div>
        </Fieldset>

        <Fieldset legend={c.characters} hint={c.charactersHint}>
          {characters.length === 0 ? (
            <p className="text-sm text-muted">
              {c.charactersEmpty}{' '}
              <Link href="/app/personnages" className="font-semibold text-fg underline-offset-2 hover:underline">
                {c.charactersCreate}
              </Link>
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {characters.map((ch) => {
                const on = characterIds.includes(ch.id);
                return (
                  <ChoiceCard
                    key={ch.id}
                    type="checkbox"
                    className="rounded-full px-3 py-1.5"
                    inputProps={{
                      checked: on,
                      onChange: () => setValue('characterIds', on ? characterIds.filter((x) => x !== ch.id) : [...characterIds, ch.id]),
                    }}
                  >
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <span aria-hidden className="size-4 rounded-full border border-line-strong" style={{ background: ch.outfit_color }} />
                      {ch.name}
                    </span>
                  </ChoiceCard>
                );
              })}
            </div>
          )}
        </Fieldset>
      </div>

      {/* Résumé : coût en direct. Collé en bas sur mobile, à droite sur desktop. */}
      <aside className="lg:sticky lg:top-24">
        <Card className="space-y-4 bg-raised p-5">
          <label className={cn('flex items-start gap-3', !isPro && 'opacity-60')}>
            <input type="checkbox" className="mt-1 size-4 accent-[rgb(var(--accent))]" disabled={!isPro} {...register('quality')} />
            <span>
              <span className="flex items-center gap-1.5 text-sm font-semibold">
                <Sparkles aria-hidden className="size-4 text-teal" /> {c.quality}
              </span>
              <span className="block text-[12.5px] text-muted">{isPro ? c.qualityHint : c.qualityPro}</span>
            </span>
          </label>

          <div className="border-t border-line pt-4" aria-live="polite">
            <p className="text-[13px] text-muted">{c.cost}</p>
            <p className="mt-0.5 flex items-center gap-2 text-2xl font-bold tracking-tight">
              <Coins aria-hidden className="size-5 text-accent-ink" />
              {t(cost === 1 ? c.costOne : c.costValue, { n: cost })}
            </p>
            <p className="mt-1 text-[12.5px] text-muted">{t(c.balance, { n: balance })}</p>

            <p className="mt-3 text-[13px] text-muted">{c.renderTime}</p>
            <p className="mt-0.5 flex items-center gap-2 text-lg font-bold tracking-tight">
              <Clock aria-hidden className="size-4 text-teal" />
              {eta.label}
            </p>
            <p className="mt-0.5 text-[12px] text-subtle">
              {eta.source === 'measured' ? c.renderTimeMeasured : c.renderTimeModelled}
            </p>
          </div>

          {missing > 0 && (
            <p id="cost-warning" role="alert" className="rounded-xl border border-warn/30 bg-warn-soft px-3 py-2.5 text-[13px] text-warn">
              {t(c.insufficient, { n: missing })}{' '}
              <Link href="/app/abonnement" className="font-semibold underline underline-offset-2">
                {c.recharge}
              </Link>
            </p>
          )}

          <Button type="submit" className="w-full" disabled={pending || missing > 0} aria-describedby={missing > 0 ? 'cost-warning' : undefined} arrow>
            {pending ? c.submitting : c.submit}
          </Button>
          <p className="text-[12px] leading-relaxed text-subtle">{c.costNote} {c.renderTimeNote}</p>
          {serverError && <FieldError>{serverError}</FieldError>}
        </Card>
      </aside>
    </form>
  );
}
